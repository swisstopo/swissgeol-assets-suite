// The `@asset-sg/client-shared` barrel pulls in OpenLayers (ESM), which Jest can't load.
jest.mock('@asset-sg/client-shared', () =>
  jest
    .requireActual<
      typeof import('../../../testing/asset-search-test-helpers')
    >('../../../testing/asset-search-test-helpers')
    .createClientSharedMock({ LanguageService: class {}, PdfOverlayService: class {}, triggerDownload: jest.fn() }),
);

import { CommonModule, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { NO_ERRORS_SCHEMA, Pipe, PipeTransform } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LanguageService, PdfOverlayService } from '@asset-sg/client-shared';
import { AssetFile } from '@asset-sg/shared/v2';
import { TranslateModule } from '@ngx-translate/core';
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
import { RxFor } from '@rx-angular/template/for';
import { of } from 'rxjs';
import { StubReferencePipe } from '../../../testing/asset-search-test-helpers';
import { AssetViewerFilesTagComponent } from './asset-viewer-files-tag/asset-viewer-files-tag.component';
import { AssetViewerFilesComponent } from './asset-viewer-files.component';
import { FileSizePipe } from './file-size.pipe';

@Pipe({ name: 'fileName', standalone: true })
class StubFileNamePipe implements PipeTransform {
  transform(file: AssetFile): string {
    return file.alias ?? file.name;
  }
}

@Pipe({ name: 'filePage', standalone: true })
class StubFilePagePipe implements PipeTransform {
  transform(pageCount: number): string {
    return `${pageCount} pages`;
  }
}

const file = (id: number, name: string, formatCode: string, extra: Partial<AssetFile> = {}): AssetFile =>
  ({
    id,
    name,
    alias: null,
    size: 2_500_000,
    legalDocCode: null,
    formatCode,
    pageCount: null,
    ...extra,
  }) as unknown as AssetFile;

describe(AssetViewerFilesComponent, () => {
  let fixture: ComponentFixture<AssetViewerFilesComponent>;

  const render = (files: AssetFile[], showFormat?: boolean) => {
    TestBed.configureTestingModule({
      declarations: [AssetViewerFilesComponent, AssetViewerFilesTagComponent, FileSizePipe],
      imports: [CommonModule, RxFor, TranslateModule.forRoot(), StubReferencePipe, StubFileNamePipe, StubFilePagePipe],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        DecimalPipe,
        { provide: HttpClient, useValue: {} },
        { provide: LanguageService, useValue: { locale$: of('en-US') } },
        { provide: PdfOverlayService, useValue: {} },
        // `rxFor` renders through scheduled strategies by default; `native` renders within change detection.
        provideRxRenderStrategies({ primaryStrategy: 'native' }),
      ],
    });
    fixture = TestBed.createComponent(AssetViewerFilesComponent);
    fixture.componentRef.setInput('assetId', 1);
    fixture.componentRef.setInput('files', files);
    if (showFormat !== undefined) {
      fixture.componentRef.setInput('showFormat', showFormat);
    }
    fixture.detectChanges();
  };

  const tags = (fileId: number): string[] =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        `[data-testid="file-${fileId}"] asset-sg-asset-viewer-files-tag[data-testid]`,
      ),
    ).map((it) => it.getAttribute('data-testid') + ':' + (it.textContent ?? '').trim());

  afterEach(() => fixture.destroy());

  it('shows the format of each file as a tag in the second row', () => {
    render([file(1, 'report.pdf', 'pdf'), file(2, 'well.las', 'las')], true);

    expect(tags(1)).toEqual(['file-size:2.4 MB', 'file-format:PDF']);
    expect(tags(2)).toEqual(['file-size:2.4 MB', 'file-format:LAS']);
  });

  it('shows the stored format, not one derived from the file name', () => {
    render([file(1, 'scan.pdf', 'segy')], true);

    expect(tags(1)).toEqual(['file-size:2.4 MB', 'file-format:SEG']);
  });

  it('shows no format tag by default', () => {
    render([file(1, 'report.pdf', 'pdf')]);

    expect(tags(1)).toEqual(['file-size:2.4 MB']);
  });

  it('shows the page count next to the format, even when the file has classified content', () => {
    render([file(1, 'report.pdf', 'pdf', { pageCount: 244, pageRangeClassifications: [] })], true);

    expect(tags(1)).toEqual(['file-size:2.4 MB', 'file-format:PDF', 'file-page-count:244 pages']);
  });
});
