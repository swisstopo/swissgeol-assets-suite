import { CdkAccordion, CdkAccordionItem } from '@angular/cdk/accordion';
import { AsyncPipe } from '@angular/common';
import { Component, EventEmitter, inject, Output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ButtonComponent, fromAppShared } from '@asset-sg/client-shared';
import { SvgIconComponent } from '@ngneat/svg-icon';
import { Store } from '@ngrx/store';
import { TranslateModule } from '@ngx-translate/core';
import { StyleFunction } from 'ol/style/Style';
import { BehaviorSubject } from 'rxjs/internal/BehaviorSubject';
import {
  availableLayerStyles,
  defaultLayerStyle,
  LayerStyleIdentification,
  nextLayerStyle,
} from '../../shared/map-configuration/map-layer-styles';
import { AppStateWithAssetSearch } from '../../state/asset-search/asset-search.reducer';
import { selectHasNoActiveFilters } from '../../state/asset-search/asset-search.selector';

@Component({
  selector: 'asset-sg-map-legend',
  imports: [CdkAccordion, CdkAccordionItem, SvgIconComponent, ButtonComponent, AsyncPipe, TranslateModule],
  templateUrl: './map-legend.component.html',
  styleUrl: './map-legend.component.scss',
})
export class MapLegendComponent {
  @Output() public readonly changeStyle = new EventEmitter<StyleFunction>();

  private readonly store: Store<AppStateWithAssetSearch> = inject(Store);

  protected hasNoActiveFilters$ = this.store.select(selectHasNoActiveFilters);
  private activeLayerStyle: LayerStyleIdentification = defaultLayerStyle;
  private readonly isAnonymous = toSignal(this.store.select(fromAppShared.selectIsAnonymousMode));
  private readonly activeLayerStyleSubject = new BehaviorSubject(availableLayerStyles[this.activeLayerStyle]);
  protected activeLayerStyle$ = this.activeLayerStyleSubject.asObservable();

  protected handleChange() {
    this.activeLayerStyle = nextLayerStyle(this.activeLayerStyle, this.isAnonymous() ?? false);
    this.activeLayerStyleSubject.next(availableLayerStyles[this.activeLayerStyle]);
    this.changeStyle.emit(availableLayerStyles[this.activeLayerStyle].styleFunction);
  }
}
