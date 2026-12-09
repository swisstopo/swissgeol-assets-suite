import {
  Asset,
  AssetContactRole,
  AssetData,
  AssetId,
  AssetLegacyData,
  getAssetFormatCodes,
  isNotPersisted,
  isPersisted,
  LanguageCode,
  LinkedAsset,
  LocalDate,
  LocalizedItemCode,
  mapWorkflowStatusFromPrisma,
  UpdateAssetData,
} from '@asset-sg/shared/v2';
import { Prisma } from '@prisma/client';

import { CreateAssetDataWithCreator } from '@/features/assets/asset.model';
import { assetFileSelection, mapAssetFileFromPrisma } from '@/features/assets/files/prisma-file';

export type SelectedAsset = Prisma.AssetGetPayload<{ select: typeof assetSelection }>;
type SelectedLinkedAsset = Prisma.AssetGetPayload<{ select: typeof linkedAssetSelection }>;
type SelectedLegacyData = Prisma.AssetGetPayload<{ select: typeof legacyDataSelection }>;

const linkedAssetSelection = {
  assetId: true,
  titlePublic: true,
} satisfies Prisma.AssetSelect;

const legacyDataSelection = {
  sgsId: true,
  geolDataInfo: true,
  geolContactDataInfo: true,
  geolAuxDataInfo: true,
  municipality: true,
} satisfies Prisma.AssetSelect;

export const assetSelection = {
  assetId: true,
  titlePublic: true,
  titleOriginal: true,
  isNatRel: true,
  isPublic: true,
  restrictionDate: true,

  ...legacyDataSelection,

  assetKinds: {
    select: {
      assetKindItemCode: true,
    },
    orderBy: { assetKindItemCode: 'asc' },
  },
  assetLanguages: {
    select: {
      languageItemCode: true,
    },
  },
  typeNatRels: {
    select: {
      natRelItemCode: true,
    },
  },
  manCatLabelRefs: {
    select: {
      manCatLabelItemCode: true,
    },
  },
  ids: {
    select: {
      idId: true,
      id: true,
      description: true,
    },
  },
  files: {
    select: assetFileSelection,
  },
  assetContacts: {
    select: {
      contactId: true,
      role: true,
    },
  },
  assetMain: {
    select: linkedAssetSelection,
  },
  subordinateAssets: {
    select: linkedAssetSelection,
  },
  siblingXAssets: {
    select: {
      assetY: {
        select: linkedAssetSelection,
      },
    },
  },
  siblingYAssets: {
    select: {
      assetX: {
        select: linkedAssetSelection,
      },
    },
  },

  workgroupId: true,
  creatorId: true,
  createDate: true,
  receiptDate: true,
  workflow: {
    select: {
      status: true,
      hasRequestedChanges: true,
    },
  },
} satisfies Prisma.AssetSelect;

export const parseAssetFromPrisma = (data: SelectedAsset): Asset => {
  const files = data.files.map((it) => mapAssetFileFromPrisma(it));
  return {
    id: data.assetId,
    title: data.titlePublic,
    originalTitle: data.titleOriginal,
    isOfNationalInterest: data.isNatRel,
    isPublic: data.isPublic,
    restrictionDate: data.restrictionDate ? LocalDate.fromDate(data.restrictionDate) : null,
    legacyData: parseLegacyDataFromPrisma(data),
    formatCodes: getAssetFormatCodes(files),
    kindCodes: data.assetKinds.map((it) => it.assetKindItemCode),
    languageCodes: data.assetLanguages.map((it) => it.languageItemCode as LanguageCode),
    nationalInterestTypeCodes: data.typeNatRels.map((it) => it.natRelItemCode),
    topicCodes: data.manCatLabelRefs.map((it) => it.manCatLabelItemCode),
    identifiers: data.ids.map((it) => ({
      id: it.idId,
      value: it.id,
      description: it.description,
    })),
    files,
    contacts: data.assetContacts.map((it) => ({
      id: it.contactId,
      role: it.role as AssetContactRole,
    })),
    parent: data.assetMain === null ? null : parseLinkedAsset(data.assetMain),
    children: data.subordinateAssets.map(parseLinkedAsset),
    siblings: [
      ...data.siblingXAssets.map((it) => parseLinkedAsset(it.assetY)),
      ...data.siblingYAssets.map((it) => parseLinkedAsset(it.assetX)),
    ],
    workgroupId: data.workgroupId,
    creatorId: data.creatorId,
    createdAt: LocalDate.fromDate(data.createDate),
    receivedAt: data.receiptDate ? LocalDate.fromDate(data.receiptDate) : null,
    // Defensive fallback: the previous nonNullAssertion caused the app to crash (see https://github.com/swisstopo/swissgeol-assets-suite/issues/702)
    // We default to 'Draft' if the workflow is missing, though this should not happen under normal operation.
    workflowStatus: mapWorkflowStatusFromPrisma(data.workflow?.status ?? 'Draft'),
    hasRequestedChanges: data.workflow?.hasRequestedChanges ?? false,
  };
};

const parseLegacyDataFromPrisma = (data: SelectedLegacyData): AssetLegacyData | null => {
  const legacyData: AssetLegacyData = {
    sgsId: data.sgsId,
    data: data.geolDataInfo,
    contactData: data.geolContactDataInfo,
    auxiliaryData: data.geolAuxDataInfo,
    municipality: data.municipality,
  };
  return Object.values(legacyData).every((value) => value == null) ? null : legacyData;
};

const parseLinkedAsset = (data: SelectedLinkedAsset): LinkedAsset => ({
  id: data.assetId,
  title: data.titlePublic,
});

const mapDataToPrisma = (data: AssetData) =>
  ({
    titlePublic: data.title,
    titleOriginal: data.originalTitle,
    isNatRel: data.isOfNationalInterest,
    isPublic: data.isPublic,
    restrictionDate: data.restrictionDate ? data.restrictionDate.toDate() : null,

    workgroup: {
      connect: {
        id: data.workgroupId,
      },
    },
    createDate: data.createdAt.toDate(),
    receiptDate: data.receivedAt ? data.receivedAt.toDate() : null,
  }) satisfies Partial<Prisma.AssetCreateInput & Prisma.AssetUpdateInput>;

export const mapAssetDataToPrismaCreate = (data: CreateAssetDataWithCreator): Prisma.AssetCreateInput => ({
  ...mapDataToPrisma(data),
  isExtract: false,
  assetKinds: {
    createMany: {
      data: data.kindCodes.map((code) => ({
        assetKindItemCode: code,
      })),
      skipDuplicates: true,
    },
  },
  assetLanguages: {
    createMany: {
      data: data.languageCodes.map((code) => ({
        languageItemCode: code,
      })),
      skipDuplicates: true,
    },
  },
  typeNatRels: {
    createMany: {
      data: data.nationalInterestTypeCodes.map((code) => ({
        natRelItemCode: code,
      })),
      skipDuplicates: true,
    },
  },
  manCatLabelRefs: {
    createMany: {
      data: data.topicCodes.map((code) => ({
        manCatLabelItemCode: code,
      })),
      skipDuplicates: true,
    },
  },
  ids: {
    createMany: {
      data: data.identifiers.map((it) => ({
        id: it.value,
        description: it.description,
      })),
      skipDuplicates: true,
    },
  },
  assetContacts: {
    createMany: {
      data: data.contacts.map((it) => ({
        contactId: it.id,
        role: it.role,
      })),
      skipDuplicates: true,
    },
  },
  assetMain:
    data.parent == null
      ? undefined
      : {
          connect: {
            assetId: data.parent,
          },
        },

  // In the mapping of this repo,
  // `siblingYAssets` contains mappings to siblings whose `id` is greater than our own,
  // while `siblingXAssets` contains the mappings where our `id` is greater.
  // This guarantees that we have no duplicate siblings by ensuring that `x > y` for all siblings.
  // As ids increment, we know that any siblings present here will have an `id` lesser than
  // the asset that we are creating here.
  // This means we can simply put all siblings into `siblingXAssets`.
  siblingXAssets: {
    createMany: {
      data: data.siblings.map((siblingId) => ({
        assetYId: siblingId,
      })),
      skipDuplicates: true,
    },
  },

  creator: {
    connect: {
      id: data.creatorId,
    },
  },

  workflow: {
    create: {
      review: { create: {} },
      approval: { create: {} },
      assignee: { connect: { id: data.creatorId } },
    },
  },
});

export const mapAssetDataToPrismaUpdate = (id: AssetId, data: UpdateAssetData): Prisma.AssetUpdateInput => ({
  ...mapDataToPrisma(data),
  assetKinds: mapAssetKindsToPrismaUpdate(id, data.kindCodes),
  assetLanguages: mapAssetLanguagesToPrismaUpdate(id, data.languageCodes),
  typeNatRels: {
    // We can't detect which typeNatRels are already mapped as they use a separate id number which we do not use outside the database.
    // This means we have to delete all rels everytime, and then recreate them.
    deleteMany: {
      assetId: id,
    },
    createMany: {
      data: [...new Set(data.nationalInterestTypeCodes)].map((code) => ({
        natRelItemCode: code,
      })),
    },
  },
  manCatLabelRefs: {
    deleteMany: {
      assetId: id,
      manCatLabelItemCode: { notIn: data.topicCodes },
    },
    createMany: {
      data: data.topicCodes.map((code) => ({
        manCatLabelItemCode: code,
      })),
      skipDuplicates: true,
    },
  },
  ids: {
    deleteMany: {
      assetId: id,
      idId: { notIn: data.identifiers.filter(isPersisted).map((it) => it.id) },
    },
    createMany: {
      data: data.identifiers.filter(isNotPersisted).map((it) => ({
        id: it.value,
        description: it.description,
      })),
      skipDuplicates: true,
    },
    update: data.identifiers.filter(isPersisted).map((it) => ({
      where: {
        idId: it.id,
      },
      data: {
        id: it.value,
        description: it.description,
      },
    })),
  },
  files: {
    deleteMany: {
      assetId: id,
      id: {
        notIn: data.files.map((it) => it.id),
      },
    },
    updateMany: data.files.flatMap((it) => [
      {
        where: { id: it.id, assetId: id },
        data: {
          legalDocItemCode: it.legalDocCode,
          pageRangeClassifications: it.pageRangeClassifications
            ? (it.pageRangeClassifications as unknown as Prisma.JsonArray)
            : Prisma.JsonNull,
        },
      },
      ...(it.formatCode === undefined
        ? []
        : [
            {
              where: { id: it.id, assetId: id, assetFormatItemCode: { not: it.formatCode } },
              data: {
                assetFormatItemCode: it.formatCode,
                isFormatOverridden: true,
              },
            },
          ]),
    ]),
  },
  assetContacts: {
    deleteMany: {
      NOT: {
        OR: data.contacts.map((it) => ({
          assetId: id,
          contactId: it.id,

          // Role is part of the id, so we can't simply update it.
          role: it.role,
        })),
      },
    },
    connectOrCreate: data.contacts.map(
      (it) =>
        ({
          where: {
            assetId_contactId_role: {
              assetId: id,
              contactId: it.id,
              role: it.role,
            },
          },
          create: {
            contactId: it.id,
            role: it.role,
          },
        }) satisfies Prisma.AssetContactCreateOrConnectWithoutAssetInput,
    ),
  },

  assetMain:
    data.parent == null
      ? { disconnect: true }
      : {
          connect: { assetId: data.parent },
        },

  // In the mapping of this repo,
  // `siblingYAssets` contains mappings to siblings whose `id` is greater than our own,
  // while `siblingXAssets` contains the mappings where our `id` is greater.
  // This guarantees that we have no duplicate siblings by ensuring that `x > y` for all siblings.
  siblingXAssets: {
    deleteMany: {
      assetXId: id,
      assetYId: { notIn: data.siblings },
    },
    createMany: {
      data: data.siblings
        .filter((siblingId) => siblingId < id)
        .map((siblingId) => ({
          assetYId: siblingId,
        })),
      skipDuplicates: true,
    },
  },
  siblingYAssets: {
    deleteMany: {
      assetYId: id,
      assetXId: { notIn: data.siblings },
    },
    createMany: {
      data: data.siblings
        .filter((siblingId) => siblingId > id)
        .map((siblingId) => ({
          assetXId: siblingId,
        })),
      skipDuplicates: true,
    },
  },
});

export const mapAssetKindsToPrismaUpdate = (
  assetId: AssetId,
  codes: LocalizedItemCode[],
): Prisma.AssetKindUpdateManyWithoutAssetNestedInput => ({
  deleteMany: {
    assetId,
    assetKindItemCode: { notIn: codes },
  },
  createMany: {
    data: codes.map((code) => ({
      assetKindItemCode: code,
    })),
    skipDuplicates: true,
  },
});

export const mapAssetLanguagesToPrismaUpdate = (
  assetId: AssetId,
  codes: LanguageCode[],
): Prisma.AssetLanguageUpdateManyWithoutAssetNestedInput => ({
  deleteMany: {
    assetId,
    languageItemCode: { notIn: codes },
  },
  createMany: {
    data: codes.map((code) => ({
      languageItemCode: code,
    })),
    skipDuplicates: true,
  },
});
