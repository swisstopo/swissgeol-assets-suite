import {
  Asset,
  AssetContactRole,
  AssetSearchResult,
  AssetSearchResultItem,
  AssetSearchStats,
  AssetSearchUsageCode,
  ElasticsearchAsset,
  LanguageCode,
  LegalDocCode,
  LocalDate,
  PageStats,
  SearchType,
  User,
  WorkflowStatus,
} from '@asset-sg/shared/v2';
import { faker } from '@faker-js/faker';

// eslint-disable-next-line @nx/enforce-module-boundaries
import indexMapping from '../../../../../../development/init/elasticsearch/mappings/swissgeol_asset_asset.json';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { assetKindItems } from '../../../../../../test/data/asset-kind-item';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { languageItems } from '../../../../../../test/data/language-items';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { manCatLabelItems } from '../../../../../../test/data/man-cat-label-item';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { createTestFile, setupContractLegalDocItem } from '../../../../../../test/file-fixtures';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { clearPrismaAssets, setupDB } from '../../../../../../test/setup-db';

import { AssetRepo } from '../asset.repo';
import { ASSET_ELASTIC_INDEX } from './asset-search.constants';
import { AssetSearchService } from './asset-search.service';
import { escapeElasticQuery, normalizeFieldQuery } from './search-query.utils';
import { SearchWriterService } from './search-writer.service';

import { openElasticsearchClient } from '@/core/elasticsearch';
import { PrismaService } from '@/core/prisma.service';
import { fakeContact, fakeCreateAssetData, fakeUserData } from '@/features/assets/asset.fake';
import { CreateAssetDataWithCreator } from '@/features/assets/asset.model';
import { FileRepo } from '@/features/assets/files/file.repo';
import { WorkflowRepo } from '@/features/assets/workflow/workflow.repo';
import { GeometryDetailRepo } from '@/features/geometries/geometry-detail.repo';
import { GeometryRepo } from '@/features/geometries/geometry.repo';
import { UserRepo } from '@/features/users/user.repo';

describe(AssetSearchService, () => {
  const elastic = openElasticsearchClient();
  const prisma = new PrismaService();
  const fileRepo = new FileRepo(prisma);
  const assetRepo = new AssetRepo(prisma, fileRepo);
  const geometryRepo = new GeometryRepo(prisma);
  const geometryDetailRepo = new GeometryDetailRepo(prisma);
  const userRepo = new UserRepo(prisma);
  const workflowRepo = new WorkflowRepo(prisma);
  const service = new AssetSearchService(elastic);
  const writerService = new SearchWriterService(elastic, prisma, assetRepo, geometryRepo, geometryDetailRepo);

  beforeAll(async () => {
    const existsIndex = await elastic.indices.exists({ index: ASSET_ELASTIC_INDEX });
    if (!existsIndex) {
      await elastic.indices.create({ index: ASSET_ELASTIC_INDEX });
      await elastic.indices.putMapping({
        index: ASSET_ELASTIC_INDEX,
        ...indexMapping,
      });
    }

    await setupDB(prisma);
  });

  beforeEach(async () => {
    await clearPrismaAssets(prisma);
    await elastic.deleteByQuery({
      index: ASSET_ELASTIC_INDEX,
      query: { match_all: {} },
      refresh: true,
    });
  });

  const create = async (data: CreateAssetDataWithCreator): Promise<Asset> => {
    const asset = await assetRepo.create(data);
    await writerService.register(asset);
    return asset;
  };

  const createItem = async (data: CreateAssetDataWithCreator): Promise<AssetSearchResultItem> => {
    const asset = await create(data);
    return {
      id: asset.id,
      title: asset.title,
      isPublic: asset.isPublic,
      formatCodes: asset.formatCodes,
      kindCodes: asset.kindCodes,
      topicCodes: asset.topicCodes,
      contacts: asset.contacts,
      createdAt: asset.createdAt,
      geometries: [],
      workflowStatus: asset.workflowStatus,
      hasRequestedChanges: asset.hasRequestedChanges,
    };
  };

  const createItemWithKinds = (user: User, kindCodes: string[]): Promise<AssetSearchResultItem> =>
    createItem({ ...fakeCreateAssetData(), kindCodes, creatorId: user.id });

  const assertHit = (hit: ElasticsearchAsset, asset: Asset): void => {
    expect(hit.id).toEqual(asset.id);
    expect(hit.title).toEqual(asset.title);
    expect(hit.originalTitle).toEqual(asset.originalTitle);
    expect(hit.sgsId).toEqual(asset.legacyData?.sgsId ?? null);
    expect(hit.createdAt).toEqual(asset.createdAt.toString());
    expect(hit.kindCodes).toEqual(asset.kindCodes);
    expect(hit.usageCode).toEqual(asset.isPublic ? AssetSearchUsageCode.Public : AssetSearchUsageCode.Internal);
    expect(hit.authorIds).toEqual([]);
    expect(hit.contactNames).toEqual([]);
    expect(hit.topicCodes).toEqual([]);

    const languageCodes = asset.languageCodes.length === 0 ? ['None'] : asset.languageCodes;
    expect(hit.languageCodes).toEqual(languageCodes);
  };

  describe('register', () => {
    it('adds an asset to elasticsearch', async () => {
      // Given
      const asset = await assetRepo.create({
        ...fakeCreateAssetData(),
        creatorId: (await userRepo.create(fakeUserData())).id,
      });

      // When
      await writerService.register(asset);

      // Then
      const response = await elastic.search({
        index: ASSET_ELASTIC_INDEX,
        size: 10_000,
        _source: true,
      });
      expect(response.hits.hits.length).toEqual(1);

      const hit = response.hits.hits[0]._source as ElasticsearchAsset;
      assertHit(hit, asset);
    });
  });

  describe('file formats', () => {
    beforeAll(async () => {
      await setupContractLegalDocItem(prisma);
    });

    const createUserAndAsset = async (register = false) => {
      const user = await userRepo.create(fakeUserData());
      const data = { ...fakeCreateAssetData(), title: faker.string.uuid(), creatorId: user.id };
      const asset = register ? await create(data) : await assetRepo.create(data);
      return { user, asset };
    };

    const searchByTitle = async (title: string, user: User): Promise<AssetSearchResult> =>
      service.search({ type: SearchType.Asset, text: title }, user);

    const registerReloaded = async (id: number): Promise<void> => {
      const asset = await assetRepo.find(id);
      if (asset == null) {
        throw new Error(`asset ${id} not found`);
      }
      await writerService.register(asset);
    };

    it('indexes the distinct formats of non-legal files and updates them when files change', async () => {
      // Given
      const { user, asset } = await createUserAndAsset();
      await createTestFile(prisma, asset.id, { name: 'data.csv', formatCode: 'db' });
      await createTestFile(prisma, asset.id, { name: 'report.pdf' });
      const secondPdf = await createTestFile(prisma, asset.id, { name: 'appendix.pdf' });
      await createTestFile(prisma, asset.id, {
        name: 'contract.pdf',
        formatCode: 'textAnalog',
        legalDocItemCode: LegalDocCode.Contract,
      });

      // When
      await registerReloaded(asset.id);

      // Then
      const result = await searchByTitle(asset.title, user);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].formatCodes).toEqual(['pdf', 'db']);

      // When a file's format is changed
      await prisma.file.update({ where: { id: secondPdf.id }, data: { assetFormatItemCode: 'las' } });
      await registerReloaded(asset.id);

      // Then
      expect((await searchByTitle(asset.title, user)).data[0].formatCodes).toEqual(['pdf', 'las', 'db']);
    });

    it('indexes an empty format list for an asset with only legal files', async () => {
      // Given
      const { user, asset } = await createUserAndAsset();
      await createTestFile(prisma, asset.id, { name: 'contract.pdf', legalDocItemCode: LegalDocCode.Contract });

      // When
      await registerReloaded(asset.id);

      // Then
      const result = await searchByTitle(asset.title, user);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].formatCodes).toEqual([]);
    });

    it('returns an empty format list for documents indexed without formats', async () => {
      // Given
      const { user, asset } = await createUserAndAsset(true);
      const stored = await elastic.get<ElasticsearchAsset>({ index: ASSET_ELASTIC_INDEX, id: `${asset.id}` });
      const staleData = JSON.parse(stored._source?.data ?? '{}');
      delete staleData.formatCodes;
      await elastic.update({
        index: ASSET_ELASTIC_INDEX,
        id: `${asset.id}`,
        doc: { data: JSON.stringify({ ...staleData, formatCode: 'pdf' }) },
        refresh: true,
      });

      // When
      const result = await searchByTitle(asset.title, user);

      // Then
      expect(result.data).toHaveLength(1);
      expect(result.data[0].formatCodes).toEqual([]);
      expect(result.data[0]).not.toHaveProperty('formatCode');
    });
  });

  describe('workflow fields', () => {
    const searchAll = async (user: User, decode: boolean) =>
      (await service.search({ type: SearchType.Asset }, user, { decode })).data;

    it('indexes the status and the requested-changes flag of an asset', async () => {
      const user = await userRepo.create(fakeUserData());
      const asset = await create({ ...fakeCreateAssetData(), creatorId: user.id });

      for (const decode of [true, false]) {
        const [item] = await searchAll(user, decode);
        expect(item.id).toEqual(asset.id);
        expect(item.workflowStatus).toEqual(WorkflowStatus.Draft);
        expect(item.hasRequestedChanges).toEqual(false);
      }
    });

    it('updates the indexed fields when the workflow changes and the asset is registered again', async () => {
      const user = await userRepo.create(fakeUserData());
      const asset = await create({ ...fakeCreateAssetData(), creatorId: user.id });

      const { asset: updatedAsset } = await workflowRepo.change(asset.id, {
        creatorId: user.id,
        comment: null,
        hasRequestedChanges: true,
        from: { status: WorkflowStatus.Draft, assigneeId: user.id },
        to: { status: WorkflowStatus.InReview, assigneeId: user.id },
      });
      await writerService.register(updatedAsset);

      for (const decode of [true, false]) {
        const [item] = await searchAll(user, decode);
        expect(item.workflowStatus).toEqual(WorkflowStatus.InReview);
        expect(item.hasRequestedChanges).toEqual(true);
      }
    });
  });

  describe('deleteFromIndex', () => {
    it('deletes an an asset from elastic search', async () => {
      // Given
      const asset = await assetRepo.create({
        ...fakeCreateAssetData(),
        creatorId: (await userRepo.create(fakeUserData())).id,
      });
      await writerService.register(asset);

      // When
      await writerService.deleteFromIndex(asset.id);

      const response = await elastic.search({
        index: ASSET_ELASTIC_INDEX,
        size: 10_000,
        _source: true,
      });
      //Then
      expect(response.hits.hits.length).toEqual(0);
    });
  });

  describe('search', () => {
    const assertSingleResult = (result: AssetSearchResult, asset: AssetSearchResultItem): void => {
      expect(result.page).toEqual({ total: 1, size: 1, offset: 0 } as PageStats);
      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toEqual(asset);
    };

    const testSearchInProperty =
      <T extends string | number>(
        text: T,
        setup: (
          asset: CreateAssetDataWithCreator,
          text: T,
        ) => CreateAssetDataWithCreator | Promise<CreateAssetDataWithCreator>,
      ) =>
      async () => {
        // Given
        const user = await userRepo.create(fakeUserData());
        const data = await setup({ ...fakeCreateAssetData(), creatorId: user.id }, text);
        const asset = await createItem(data);
        await createItem({ ...fakeCreateAssetData(), creatorId: user.id });

        // When
        const result = await service.search(
          {
            type: SearchType.Asset,
            text: `${text}`,
          },
          user,
        );

        // Then
        assertSingleResult(result, asset);
      };

    const millisPerDay = 1000 * 60 * 60 * 24;

    it(
      'finds text in title',
      testSearchInProperty(faker.string.uuid(), (asset, text) => ({
        ...asset,
        title: text,
      })),
    );

    it(
      'finds text in originalTitle',
      testSearchInProperty(faker.string.uuid(), (asset, text) => ({
        ...asset,
        originalTitle: text,
      })),
    );

    const contactData = fakeContact();
    it(
      'finds text in contactNames',
      testSearchInProperty(contactData.name, async (asset) => {
        const { kindCode, ...data } = contactData;
        const contact = await prisma.contact.create({
          data: {
            ...data,
            contactKindItemCode: kindCode,
          },
        });
        return {
          ...asset,
          contacts: [{ id: contact.contactId, role: AssetContactRole.Author }],
        };
      }),
    );

    it('finds assets by minimum createdAt', async () => {
      // Given
      const user = await userRepo.create(fakeUserData());
      const asset = await createItem({ ...fakeCreateAssetData(), creatorId: user.id });
      await createItem({
        ...fakeCreateAssetData(),
        createdAt: LocalDate.fromDate(new Date(asset.createdAt.toDate().getTime() - millisPerDay * 2)),
        creatorId: user.id,
      });

      // When
      const result = await service.search(
        {
          type: SearchType.Asset,
          createdAt: {
            min: LocalDate.fromDate(new Date(asset.createdAt.toDate().getTime() - millisPerDay)),
          },
        },
        user,
      );

      // Then
      assertSingleResult(result, asset);
    });

    it('finds assets by maximum createdAt', async () => {
      // Given
      const user = await userRepo.create(fakeUserData());
      const asset = await createItem({ ...fakeCreateAssetData(), creatorId: user.id });
      await createItem({
        ...fakeCreateAssetData(),
        createdAt: LocalDate.fromDate(new Date(asset.createdAt.toDate().getTime() + millisPerDay * 2)),
        creatorId: user.id,
      });

      // When
      const result = await service.search(
        {
          type: SearchType.Asset,
          createdAt: {
            max: LocalDate.fromDate(new Date(asset.createdAt.toDate().getTime() + millisPerDay)),
          },
        },
        user,
      );

      // Then
      assertSingleResult(result, asset);
    });

    it('finds assets by createdAt range', async () => {
      // Given
      const asset = await createItem({
        ...fakeCreateAssetData(),
        creatorId: (await userRepo.create(fakeUserData())).id,
      });
      await createItem({
        ...fakeCreateAssetData(),
        createdAt: LocalDate.fromDate(new Date(asset.createdAt.toDate().getTime() + millisPerDay * 2)),
        creatorId: (await userRepo.create(fakeUserData())).id,
      });
      await createItem({
        ...fakeCreateAssetData(),
        createdAt: LocalDate.fromDate(new Date(asset.createdAt.toDate().getTime() - millisPerDay * 2)),
        creatorId: (await userRepo.create(fakeUserData())).id,
      });
      const user = await userRepo.create(fakeUserData());

      // When
      const result = await service.search(
        {
          type: SearchType.Asset,
          createdAt: {
            min: LocalDate.fromDate(new Date(asset.createdAt.toDate().getTime() - millisPerDay)),
            max: LocalDate.fromDate(new Date(asset.createdAt.toDate().getTime() + millisPerDay)),
          },
        },
        user,
      );

      // Then
      assertSingleResult(result, asset);
    });

    it('finds assets by languageCode', async () => {
      // Given
      const [code1, code2, code3] = languageItems.map((it) => it.languageItemCode as LanguageCode);
      const asset = await createItem({
        ...fakeCreateAssetData(),
        languageCodes: [code1],
        creatorId: (await userRepo.create(fakeUserData())).id,
      });
      await createItem({
        ...fakeCreateAssetData(),
        languageCodes: [code2],
        creatorId: (await userRepo.create(fakeUserData())).id,
      });
      await createItem({
        ...fakeCreateAssetData(),
        languageCodes: [code3],
        creatorId: (await userRepo.create(fakeUserData())).id,
      });
      const user = await userRepo.create(fakeUserData());

      // When
      const result = await service.search(
        {
          type: SearchType.Asset,
          languageCodes: [code1],
        },
        user,
      );

      // Then
      assertSingleResult(result, asset);
    });

    it('finds assets by kindCodes', async () => {
      // Given
      const [code1, code2, code3] = assetKindItems.map((it) => it.assetKindItemCode);
      const user = await userRepo.create(fakeUserData());
      const asset = await createItemWithKinds(user, [code1]);
      await createItemWithKinds(user, [code2]);
      await createItemWithKinds(user, [code3]);

      // When
      const result = await service.search(
        {
          type: SearchType.Asset,
          kindCodes: [code1],
        },
        user,
      );

      // Then
      assertSingleResult(result, asset);
    });

    it('finds assets that have several types by any one of them', async () => {
      // Given
      const [code1, code2, code3] = assetKindItems.map((it) => it.assetKindItemCode);
      const user = await userRepo.create(fakeUserData());
      const multiple = await createItemWithKinds(user, [code1, code2]);
      await createItemWithKinds(user, [code3]);

      // When
      const byFirst = await service.search({ type: SearchType.Asset, kindCodes: [code1] }, user);
      const bySecond = await service.search({ type: SearchType.Asset, kindCodes: [code2] }, user);

      // Then
      assertSingleResult(byFirst, multiple);
      assertSingleResult(bySecond, multiple);
    });

    it('finds assets matching any of several selected types', async () => {
      // Given
      const [code1, code2, code3, code4] = assetKindItems.map((it) => it.assetKindItemCode);
      const user = await userRepo.create(fakeUserData());
      await createItemWithKinds(user, [code1, code2]);
      await createItemWithKinds(user, [code3]);
      await createItemWithKinds(user, [code4]);

      // When
      const result = await service.search({ type: SearchType.Asset, kindCodes: [code2, code3] }, user);

      // Then
      expect(result.page.total).toEqual(2);
    });

    it('does not duplicate assets that match several of the selected types', async () => {
      // Given
      const [code1, code2, code3] = assetKindItems.map((it) => it.assetKindItemCode);
      const user = await userRepo.create(fakeUserData());
      const multiple = await createItemWithKinds(user, [code1, code2]);
      await createItemWithKinds(user, [code3]);

      // When
      const result = await service.search({ type: SearchType.Asset, kindCodes: [code1, code2] }, user);

      // Then
      assertSingleResult(result, multiple);
    });

    it('finds assets by topicCode', async () => {
      // Given
      const [code1, code2, code3] = manCatLabelItems.map((it) => it.manCatLabelItemCode);
      const user = await userRepo.create(fakeUserData());
      const asset = await createItem({
        ...fakeCreateAssetData(),
        topicCodes: [code1],
        creatorId: user.id,
      });
      await createItem({ ...fakeCreateAssetData(), topicCodes: [code2], creatorId: user.id });
      await createItem({ ...fakeCreateAssetData(), topicCodes: [code3], creatorId: user.id });

      // When
      const result = await service.search(
        {
          type: SearchType.Asset,
          topicCodes: [code1],
        },
        user,
      );

      // Then
      assertSingleResult(result, asset);
    });

    it('finds assets by usageCode', async () => {
      // Given
      const usageCode = AssetSearchUsageCode.Public;
      const user = await userRepo.create(fakeUserData());
      const asset = await createItem({
        ...fakeCreateAssetData(),
        isPublic: true,
        creatorId: user.id,
      });
      await createItem({
        ...fakeCreateAssetData(),
        isPublic: false,
        creatorId: user.id,
      });

      // When
      const result = await service.search(
        {
          type: SearchType.Asset,
          usageCodes: [usageCode],
        },
        user,
      );

      // Then
      assertSingleResult(result, asset);
    });

    it('finds assets by authorId', async () => {
      // Given
      const { kindCode: kindCode1, ...data1 } = fakeContact();
      const contact1 = await prisma.contact.create({
        data: {
          ...data1,
          contactKindItemCode: kindCode1,
        },
      });

      const { kindCode: kindCode2, ...data2 } = fakeContact();
      const contact2 = await prisma.contact.create({
        data: {
          ...data2,
          contactKindItemCode: kindCode2,
        },
      });

      const user = await userRepo.create(fakeUserData());
      const asset = await createItem({
        ...fakeCreateAssetData(),
        contacts: [{ id: contact1.contactId, role: AssetContactRole.Author }],
        creatorId: user.id,
      });
      await createItem({
        ...fakeCreateAssetData(),
        contacts: [{ id: contact1.contactId, role: AssetContactRole.Supplier }],
        creatorId: user.id,
      });
      await createItem({
        ...fakeCreateAssetData(),
        contacts: [{ id: contact2.contactId, role: AssetContactRole.Author }],
        creatorId: user.id,
      });

      // When
      const result = await service.search(
        {
          type: SearchType.Asset,
          authorId: contact1.contactId,
        },
        user,
      );

      // Then
      assertSingleResult(result, asset);
    });
  });

  describe('aggregate', () => {
    const assertSingleStats = (stats: AssetSearchStats, asset: Asset): void => {
      expect(stats).not.toBeNull();
      expect(stats.kindCodes).toEqual(asset.kindCodes.map((it) => ({ value: it, count: 1 })));
      expect(stats.languageCodes).toEqual(
        asset.languageCodes.length === 0
          ? [
              {
                count: 1,
                value: 'None',
              },
            ]
          : asset.languageCodes.map((it) => ({
              value: it,
              count: 1,
            })),
      );
      expect(stats.usageCodes).toEqual([
        {
          value: asset.isPublic ? AssetSearchUsageCode.Public : AssetSearchUsageCode.Internal,
          count: 1,
        },
      ]);
      expect(stats.createdAt).toEqual({
        min: asset.createdAt,
        max: asset.createdAt,
      });
      expect(stats.authorIds).toEqual(
        asset.contacts.filter((it) => it.role === AssetContactRole.Author).map((it) => ({ value: it.id, count: 1 })),
      );
      expect(stats.topicCodes).toEqual(asset.topicCodes.map((it) => ({ value: it, count: 1 })));
    };

    it('returns empty stats when no assets are present', async () => {
      // Given
      const user = await userRepo.create(fakeUserData());

      // When
      const result = await service.aggregate(
        {
          type: SearchType.Asset,
        },
        user,
      );

      // Then
      expect(result.total).toEqual(0);
      expect(result.authorIds).toHaveLength(0);
      expect(result.kindCodes).toHaveLength(0);
      expect(result.languageCodes).toHaveLength(0);
      expect(result.usageCodes).toHaveLength(0);
      expect(result.topicCodes).toHaveLength(0);
      expect(result.createdAt).toBeNull();
    });

    it('aggregates stats for a single asset', async () => {
      // Given
      const user = await userRepo.create(fakeUserData());
      const asset = await create({ ...fakeCreateAssetData(), creatorId: user.id });

      // When
      const result = await service.aggregate(
        {
          type: SearchType.Asset,
        },
        user,
      );

      // Then
      assertSingleStats(result, asset);
    });
  });

  describe('aggregate with several types', () => {
    it('counts an asset once for each of its types', async () => {
      // Given
      const [code1, code2, code3] = assetKindItems.map((it) => it.assetKindItemCode);
      const user = await userRepo.create(fakeUserData());
      await createItemWithKinds(user, [code1, code2]);
      await createItemWithKinds(user, [code2, code3]);

      // When
      const result = await service.aggregate({ type: SearchType.Asset }, user);

      // Then
      expect(result.total).toEqual(2);
      expect(result.kindCodes).toEqual(
        expect.arrayContaining([
          { value: code1, count: 1 },
          { value: code2, count: 2 },
          { value: code3, count: 1 },
        ]),
      );
      expect(result.kindCodes).toHaveLength(3);
    });
  });

  describe('syncWithDatabase', () => {
    it('removes old documents', async () => {
      // When
      await writerService.syncWithDatabase();

      // Then
      const response = await elastic.search({
        index: ASSET_ELASTIC_INDEX,
        size: 10_000,
        _source: true,
      });
      expect(response.hits.hits.length).toEqual(0);
    });

    it('writes assets to Elasticsearch', async () => {
      // Given
      const asset1 = await assetRepo.create({
        ...fakeCreateAssetData(),
        creatorId: (await userRepo.create(fakeUserData())).id,
      });
      const asset2 = await assetRepo.create({
        ...fakeCreateAssetData(),
        creatorId: (await userRepo.create(fakeUserData())).id,
      });
      const asset3 = await assetRepo.create({
        ...fakeCreateAssetData(),
        creatorId: (await userRepo.create(fakeUserData())).id,
      });

      // When
      await writerService.syncWithDatabase();

      // Then
      const response = await elastic.search({
        index: ASSET_ELASTIC_INDEX,
        size: 10_000,
        sort: {
          id: 'asc',
        },
        _source: true,
      });
      expect(response.hits.hits.length).toEqual(3);

      const hit1 = response.hits.hits[0]._source as ElasticsearchAsset;
      assertHit(hit1, asset1);

      const hit2 = response.hits.hits[1]._source as ElasticsearchAsset;
      assertHit(hit2, asset2);

      const hit3 = response.hits.hits[2]._source as ElasticsearchAsset;
      assertHit(hit3, asset3);
    }, 15_000);

    it('reports final progress when no assets were synced', async () => {
      // When
      const progress: number[] = [];
      await writerService.syncWithDatabase((percentage) => {
        progress.push(percentage);
      });

      // Then
      expect(progress).toEqual([1]);
    });
  });

  describe('AssetSearchService utility functions', () => {
    describe('escapeElasticQuery', () => {
      describe('simple escaping', () => {
        it('should escape Elasticsearch special characters that are not explicitly needed by the app', () => {
          // Test logical operators
          expect(escapeElasticQuery('test && value')).toBe('test \\&& value');
          expect(escapeElasticQuery('test || value')).toBe('test \\|| value');
          expect(escapeElasticQuery('test!value')).toBe('test\\!value');

          // Test grouping characters
          expect(escapeElasticQuery('test(value)')).toBe('test\\(value\\)');
          expect(escapeElasticQuery('test{value}')).toBe('test\\{value\\}');
          expect(escapeElasticQuery('test[value]')).toBe('test\\[value\\]');

          // Test query modifiers
          expect(escapeElasticQuery('test^value')).toBe('test\\^value');
          expect(escapeElasticQuery('test"value"')).toBe('test\\"value\\"');
          expect(escapeElasticQuery('test~value')).toBe('test\\~value');
          expect(escapeElasticQuery('test+value')).toBe('test\\+value');
          expect(escapeElasticQuery('test-value')).toBe('test\\-value');
          expect(escapeElasticQuery('test=value')).toBe('test\\=value');
          expect(escapeElasticQuery('test?value')).toBe('test\\?value');

          // Test escape and path characters
          expect(escapeElasticQuery('test\\value')).toBe('test\\\\value');
          expect(escapeElasticQuery('test/value')).toBe('test\\/value');
        });

        it('should preserve wildcards (*)', () => {
          const input = 'test*value*';
          const result = escapeElasticQuery(input);
          expect(result).toBe('test*value*');
        });

        it('should handle empty string', () => {
          const input = '';
          const result = escapeElasticQuery(input);
          expect(result).toBe('');
        });
      });

      describe('colon handling', () => {
        it('should un-escape title field', () => {
          const input = 'title:My Title';
          const result = escapeElasticQuery(input);
          expect(result).toBe('title:My Title');
        });

        it('should un-escape originalTitle field', () => {
          const input = 'originalTitle:Original';
          const result = escapeElasticQuery(input);
          expect(result).toBe('originalTitle:Original');
        });

        it('should un-escape contactNames field', () => {
          const input = 'contactNames:John Doe';
          const result = escapeElasticQuery(input);
          expect(result).toBe('contactNames:John Doe');
        });

        it('should un-escape sgsId field', () => {
          const input = 'sgsId:ABC123';
          const result = escapeElasticQuery(input);
          expect(result).toBe('sgsId:ABC123');
        });

        it('should un-escape alternativeIds field', () => {
          const input = 'alternativeIds:ABC123';
          const result = escapeElasticQuery(input);
          expect(result).toBe('alternativeIds:ABC123');
        });

        it('should be case insensitive for field names', () => {
          const input = 'TITLE:Test TiTlE:Another';
          const result = escapeElasticQuery(input);
          expect(result).toBe('title:Test title:Another');
        });

        it('should escape colons that are not part of allowed fields', () => {
          const input = 'unknown:field some:value';
          const result = escapeElasticQuery(input);
          expect(result).toBe('unknown\\:field some\\:value');
        });
      });

      describe('complex cases', () => {
        it('should handle complex queries with multiple special characters', () => {
          const input = 'title:Test && (value || another) + more*';
          const result = escapeElasticQuery(input);
          expect(result).toBe('title:Test \\&& \\(value \\|| another\\) \\+ more*');
        });

        it('should handle strings with only special characters', () => {
          const input = '&&||!(){}[]';
          const result = escapeElasticQuery(input);
          expect(result).toBe('\\&&\\||\\!\\(\\)\\{\\}\\[\\]');
        });

        it('should handle mixed allowed and non-allowed field names', () => {
          const input = 'title:Valid test:invalid sgsId:123';
          const result = escapeElasticQuery(input);
          expect(result).toBe('title:Valid test\\:invalid sgsId:123');
        });

        it('should preserve wildcards in field values', () => {
          const input = 'title:Test*Value*';
          const result = escapeElasticQuery(input);
          expect(result).toBe('title:Test*Value*');
        });
      });
    });

    describe('normalizeFieldQuery', () => {
      describe('field normalizations', () => {
        it('should normalize title_public to title', () => {
          const input = 'title_public:Test';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('title:Test');
        });

        it('should normalize title__public to title (multiple underscores)', () => {
          const input = 'title__public:Test';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('title:Test');
        });

        it('should normalize title_original to originalTitle', () => {
          const input = 'title_original:Test';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('originalTitle:Test');
        });

        it('should normalize contact_name to contactNames', () => {
          const input = 'contact_name:John';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('contactNames:John');
        });

        it('should normalize asset_id to id', () => {
          const input = 'asset_id:123';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('id:123');
        });

        it('should normalize sgs_id to sgsId', () => {
          const input = 'sgs_id:ABC';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('sgsId:ABC');
        });

        it('should be case insensitive', () => {
          const input = 'TITLE_PUBLIC:Test';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('title:Test');
        });

        it('should handle empty string', () => {
          const input = '';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('');
        });

        it('should not modify non-matching fields', () => {
          const input = 'someOtherField:Value';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('someOtherField:Value');
        });

        it('should handle contact___name with multiple underscores', () => {
          const input = 'contact___name:John';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('contactNames:John');
        });

        it('should handle asset__id with multiple underscores', () => {
          const input = 'asset__id:456';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('id:456');
        });

        it('should handle sgs____id with multiple underscores', () => {
          const input = 'sgs____id:XYZ';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('sgsId:XYZ');
        });
      });

      describe('complex cases', () => {
        it('should handle multiple normalizations in one query', () => {
          const input = 'title_public:Test contact_name:John asset_id:123';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('title:Test contactNames:John id:123');
        });

        it('should handle title with no underscores but original with underscores', () => {
          const input = 'titlepublic:Test title_original:Original';
          const result = normalizeFieldQuery(input);
          // titlepublic matches title(_*)public (zero underscores), so it gets normalized
          expect(result).toBe('title:Test originalTitle:Original');
        });
        it('should handle mixed case with underscores', () => {
          const input = 'Title_Public:Test CONTACT_Name:John';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('title:Test contactNames:John');
        });

        it('should handle all field normalizations in complex query', () => {
          const input = 'title_public:Geology title_original:Geologie contact_name:Smith asset_id:789 sgs_id:CH123';
          const result = normalizeFieldQuery(input);
          expect(result).toBe('title:Geology originalTitle:Geologie contactNames:Smith id:789 sgsId:CH123');
        });
      });
    });
  });
});
