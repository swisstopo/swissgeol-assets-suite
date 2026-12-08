import { pipeline } from 'node:stream/promises';
import {
  Asset,
  AssetEditPolicy,
  AssetFile,
  AssetFileMetadataResponse,
  AssetFileSchema,
  AssetFileSignedUrlSchema,
  AssetPolicy,
  convert,
  LegalDocCode,
  User,
} from '@asset-sg/shared/v2';
import {
  Controller,
  DefaultValuePipe,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Logger,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { plainToInstance } from 'class-transformer';
import { Response } from 'express';
import { authorize } from '@/core/authorize';
import { CurrentUser } from '@/core/decorators/current-user.decorator';
import { AssetRepo } from '@/features/assets/asset.repo';
import { FileS3Service } from '@/features/assets/files/file-s3.service';
import { FileRepo } from '@/features/assets/files/file.repo';
import { FileService } from '@/features/assets/files/file.service';
import { parseEnumFromRequest } from '@/utils/request';

@Controller('/assets/:assetId/files')
export class FilesController {
  private readonly logger = new Logger(FilesController.name);

  constructor(
    private readonly fileRepo: FileRepo,
    private readonly assetRepo: AssetRepo,
    private readonly fileS3Service: FileS3Service,
    private readonly fileService: FileService,
  ) {}

  @Get('/')
  async list(@Param('assetId', ParseIntPipe) assetId: number, @CurrentUser() user: User): Promise<AssetFileSchema[]> {
    const asset = await this.findAssetOrThrow(assetId);
    authorize(AssetEditPolicy, user).canShow(asset);

    const files = await this.fileRepo.list({ assetId });
    return convert(AssetFileSchema, files);
  }

  @Get('/:id/presigned')
  async presignedUrl(
    @Param('assetId', ParseIntPipe) assetId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
    @Query('download', new DefaultValuePipe(false), new ParseBoolPipe())
    download: boolean,
  ): Promise<AssetFileSignedUrlSchema> {
    const asset = await this.findAssetOrThrow(assetId);
    authorize(AssetPolicy, user).canShow(asset);

    const file = await this.fileRepo.find({ id, assetId: asset.id });
    if (file == null) {
      throw new HttpException('not found', HttpStatus.NOT_FOUND);
    }
    const url = await this.fileS3Service.getPresignedUrl(file.name, file.alias, download);

    return plainToInstance(AssetFileSignedUrlSchema, { url });
  }

  @Get('/:id/metadata')
  async getMetadata(
    @Param('assetId', ParseIntPipe) assetId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
  ): Promise<AssetFileMetadataResponse> {
    const asset = await this.findAssetOrThrow(assetId);
    authorize(AssetPolicy, user).canShow(asset);

    const file = await this.fileRepo.find({ id, assetId: asset.id });
    if (file == null) {
      throw new HttpException('not found', HttpStatus.NOT_FOUND);
    }

    return this.fileService.getOrExtractMetadata(file);
  }

  @Get('/:id')
  @Header('Accept-Ranges', 'bytes')
  async download(
    @Param('assetId', ParseIntPipe) assetId: number,
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
    @CurrentUser() user: User,
    @Headers('Range') range: string,
  ) {
    const asset = await this.findAssetOrThrow(assetId);
    authorize(AssetPolicy, user).canShow(asset);

    const file = asset.files.find((it) => it.id === id);
    if (file == null) {
      throw new HttpException('not found', HttpStatus.NOT_FOUND);
    }

    if (res.destroyed) {
      return;
    }

    const abortController = new AbortController();
    const abortIfUnfinished = () => {
      if (!res.writableFinished) {
        abortController.abort();
      }
    };
    res.once('close', abortIfUnfinished);

    try {
      const fileStream = await this.fileS3Service.load(file.name, range, abortController.signal);
      if (fileStream == null) {
        throw new HttpException('not found', HttpStatus.NOT_FOUND);
      }

      res.setHeader('Content-Disposition', `filename="${file.name}"`);
      res.setHeader('Content-Length', fileStream.metadata.byteCount ?? 0);
      res.setHeader('Content-Type', fileStream.metadata.mediaType ?? 'application/octet-stream');
      res.status(range ? HttpStatus.PARTIAL_CONTENT : HttpStatus.OK);

      await pipeline(fileStream.content, res, { signal: abortController.signal });
    } catch (error) {
      if (abortController.signal.aborted && error instanceof Error && error.name === 'AbortError') {
        return;
      }
      if (!res.destroyed) {
        throw error;
      }
      this.logger.warn('Error streaming file from S3', { error, fileName: file.name });
    } finally {
      res.off('close', abortIfUnfinished);
      abortIfUnfinished();
    }
  }

  @Post('/')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2000 * 1024 * 1024 } }))
  async upload(
    @Param('assetId', ParseIntPipe) assetId: number,
    @Req() req: Request,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: User,
  ): Promise<AssetFileSchema> {
    const asset = await this.findAssetOrThrow(assetId);
    authorize(AssetEditPolicy, user).canUpdate(asset);

    const body = req.body as {
      legalDocCode?: string;
      formatCode?: unknown;
    };
    const legalDocCode = parseEnumFromRequest(LegalDocCode, body.legalDocCode, 'Invalid legalDocCode');
    if (body.formatCode !== undefined && typeof body.formatCode !== 'string') {
      throw new HttpException('Invalid formatCode', HttpStatus.BAD_REQUEST);
    }
    const formatCode = body.formatCode || undefined;
    const record = await this.fileService.create({
      name: this.decodeFilename(file.originalname),
      size: file.size,
      legalDocCode,
      formatCode,
      assetId: asset.id,
      user,
      content: file.buffer,
      mediaType: file.mimetype,
    });
    return plainToInstance(AssetFileSchema, record);
  }

  @Post('/:id/reanalyze')
  @HttpCode(HttpStatus.ACCEPTED)
  async reanalyze(
    @Param('assetId', ParseIntPipe) assetId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
  ): Promise<AssetFile | null> {
    const asset = await this.findAssetOrThrow(assetId);
    authorize(AssetEditPolicy, user).canUpdate(asset);
    return await this.fileService.reanalyzeFile({ id, assetId: asset.id });
  }

  private async findAssetOrThrow(assetId: number): Promise<Asset> {
    const asset = await this.assetRepo.find(assetId);
    if (asset == null) {
      throw new HttpException('not found', HttpStatus.NOT_FOUND);
    }

    return asset;
  }

  /**
   * Decode filename from latin1 to utf8 to support special characters. This is a known issue with multer/busboy, in
   * that filenames are encoded in latin1 by default. The solution here is the proposed workaround from the library
   * maintainers.
   *
   * More info: https://github.com/mscdex/busboy/issues/20#issuecomment-1003622855
   */
  private decodeFilename(fileName: string): string {
    return Buffer.from(fileName, 'latin1').toString('utf8');
  }
}
