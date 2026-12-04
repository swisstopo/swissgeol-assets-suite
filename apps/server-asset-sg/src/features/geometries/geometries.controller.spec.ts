import { LV95X, LV95Y } from '@asset-sg/shared';
import {
  AssetSearchResultItem,
  GeometryAccessType,
  GeometryType,
  SearchQuerySchema,
  SearchType,
  User,
  WorkflowStatus,
} from '@asset-sg/shared/v2';
import { GeometriesController } from './geometries.controller';
import { AssetSearchService } from '@/features/assets/search/asset-search.service';

describe(GeometriesController, () => {
  it('lists the status and flag of an asset on each of its geometries', async () => {
    const item = {
      id: 7,
      isPublic: false,
      geometries: [{ id: 'g1', type: GeometryType.Point, centroid: { x: 1 as LV95X, y: 2 as LV95Y } }],
      workflowStatus: WorkflowStatus.InReview,
      hasRequestedChanges: true,
    } as unknown as AssetSearchResultItem;

    const search = jest.fn().mockResolvedValue({ data: [item] });
    const controller = new GeometriesController({ search } as unknown as AssetSearchService);
    const user = { roles: new Map() } as unknown as User;

    const csv = await controller.list({ type: SearchType.Asset } as SearchQuerySchema, user);

    expect(csv).toEqual(`g1;7;;${GeometryAccessType.Internal};1;2;InReview;1`);
  });
});
