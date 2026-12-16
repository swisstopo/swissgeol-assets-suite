# Changelog

## [Unreleased]

## v.1.24.0

### Added

- File formats are now stored per file instead of per asset and can be edited for each file in the asset editor. The formats of an asset are derived from its files, and are shown in the asset views, indexed for search, exported, and preserved during synchronization. Mixed formats are detected automatically. The migration moves existing asset formats to their files; after deploying, a full Elasticsearch reindex is needed.
- Opening an asset or resource that does not exist now returns a "not found" error and redirects to the parent page where applicable. Invalid IDs are rejected with a validation error.
- An asset can now have multiple asset types. The "Type" field in the editor is a checkbox multiselect like "Language", and the search details, the result table, the CSV export and the GeoPackage export show every selected type. Existing assets keep their current type.
- The map has a new "Workflow status" layer that colors assets by their workflow status (Draft, In review, Reviewed, Requested changes, Published). After deploying, a full Elasticsearch reindex is needed for the colors to show up.

### Changed

- The API and the search index now use `kindCodes` (a list) instead of `kindCode` for the asset types of an asset. After deploying, a full Elasticsearch reindex must take place, otherwise searching and filtering by asset type returns no results until it has run.
- Synchronization (`sync-extern` and `export-to-view`) copies all asset types of an asset. Both databases must be migrated before the next synchronization.
- The nightly PROD to PROD-View sync now publishes released assets of all workgroups instead of only swisstopo. The `SOURCE_WORKGROUP_IDS` / `DESTINATION_WORKGROUP_IDS` settings were removed.
- The search result list shows asset types and topics one per line, truncated with an ellipsis.
- In the asset viewer, the file format and page count are shown in a second row, and the page count is always displayed.

### Fixed

- Aborting a PDF preview now releases the underlying S3 connections.
- Synchronization inserts main assets before their child assets.
- Synchronization to the view database clears the seeded workgroups before exporting workgroups.

## v.1.23.2

### Security

- Pinned the nginx base image of the client and added Dependabot tracking for Docker images.
- Set `-XX:-UseBASE64Intrinsics` to avoid the Java vulnerability (java4shell).

### Changed

- The storage class is now configurable per environment.

## v.1.23.1

### Security

- Updated Node.js to 22.23.4 in the API, sync and client build images and in the CI pipeline, addressing the October 2026 Node.js security releases.

## v.1.23.0

### Added

- Export selected assets as GeoPackage (geometries + metadata).

### Changed

- The receipt date is no longer required when creating or editing an asset, and assets without one are displayed correctly.
- Updated the lists of asset kinds, formats and manual categories to the revised codelists. Exploration and prospection as well as photo and video are now merged.
- Updated the swissgeol UI library to version 1.7.0.

### Fixed

- Resetting the search filters now correctly clears the author and document date filters, and the result list closes as expected.
- Author and date filters are correctly restored when returning to the search.
- Closing the PDF preview quickly no longer causes pages to fail to render, and loading errors no longer affect other documents.
- Uploading multiple files at once no longer causes indexing conflicts that made some files fail.
- Synchronization of assets from the external database is more reliable: deleted assets are not re-synced; on failure the sync transaction is rolled back.
- The PROD-View sync no longer aborts when a main asset is exported in a later batch than its child. Main asset references that form a cycle are omitted and logged.

## v.1.22.1

### Security

- Updated Node.js to 22.23.4 in the API, sync and client build images and in the CI pipeline, addressing the October 2026 Node.js security releases.

## v.1.22.0

### Added

- Export search results to a CSV file, with the ability to select multiple results at once.
- The PDF viewer now offers a download option when a document is slow to open.
- Improved handling of large files and long-running data extraction to avoid timeouts on big uploads.

### Changed

- Navigation now preserves the selected language across the app, and outdated or invalid links are redirected to the correct page.

### Fixed

- Data extraction from very large documents no longer fails with a timeout error.
- Search results are returned more reliably.
- Switching between the Filter and Favorites tabs now retains your scroll position and view state.
- Quickly switching between PDFs while one is still loading no longer causes display glitches.
- The file list in the asset viewer no longer flickers when it refreshes.
- General internal cleanup and more reliable automated tests.

## v.1.21.0

### Added

- Full-text Document Search — Search within PDF documents with results grouped by file. Indexing limited to files with 2 GB.
- PDF Viewer now has continuous scroll & incremental zoom features (CTRL + Scrollwheel or Trackpad). Lazy loading of pages.
- Asset Sync Script to sync S3 assets between environments.
- Assets remembers Disclaimer Consent for one year like in Boreholes.

### Changed

- Asset-File Relationship — Changed from many-to-many to one-to-many.
- Usage of new FileExtractionService.
- Search Results Behavior — Always close result panel on reset.
- PostgreSQL Version update to reflect DEV-Server.

### Fixed

- Document Search Results Layout — Fixed horizontal scrollbar and number of lines in result.
- Integration Tests — Added a separate local test db for integration tests

## v.1.20._0_

### Added

- Publiccode.yml so that the repository will be found and listed in the [swiss federal OSS-Catalogue](https://www.opensource.admin.ch/).
- An ext and a view (behind basic Auth) instance to INT so that features can be tested without having to deploy to prod
- Pdf text is now selectable

### Changed

- Let admins see the filters stats of all workgroups even if they are not a member, but not the corresponding assets

### Fixed

- Handle edge case if results for admins are found only in workgroups they dont have access to
- Check for workgroup of previously synced linked assets when assigning new synced Relations

## v.1.19.0

### Added

- Clipboard copy for direct link to asset
- Copy shortlink url to asset
- Status filter
- Allow for direct input of page number via input field

### Changed

- Reset to draft when a user edits an asset

### Fixed

- Wrong plural for italian
- Fix wrong calculation of z-parameter in URL when filters are removed and map is reset to default
- Fix routing on language changes to avoid rerendering UI state

## v.1.18.0

### Added

- Italienisch wurde als Sprache hinzugefügt.
- Die PDF Preview ist auch beim Reklassifizieren von Dokumenten verfügbar.
- Die PDF Preview zeigt nun auch ein Inhaltsverzeichnis an.
- Suche nach `alternativeIds` ist nun verfügbar.

### Changed

- PDF Dateien werden auf Retina Displays schärfer dargestellt.
- Die AssetId und Alternativ-Ids werden in der Asset-Detailansicht dargestellt.
- Verschiedene Fehler bei der Suche behoben (fehlendes Escaping, Fehler bei bestimmten Kombinationen)

### Fixed

## v.1.17.0

### Added

- PDF Dateien können nun auch in einem Sidepanel in der Edit-Ansicht angezeigt werden neben den Details zum Asset.

### Changed

### Fixed

- Dateinamen mit Umlauten werden nun korrekt angezeigt.
- Neu erstellte Kontakte mit allen drei Rollen werden korrekt gesynced
- Wenn eine neue Datei geöffnet wird, nachdem bereits eine geöffnet war, wird diese immer auf der ersten Seite geöffnet.
- Konflikte zwischen Dependencies wurden behoben

## v.1.16.0

### Added

- PDF Dateien können nun auch direkt in der Applikation angezeigt werden (und nicht mehr im Browsereigenen PDF-Viewer.

### Changed

- Nach dem schliessen der Detailansicht eines Assets wird die Karte nicht mehr auf die gesamte Schweiz gezoomt.

### Fixed

- Geometriedaten verschwinden nicht mehr auf der Karte, nachdem die Detailansicht eines Assets geöffnet und wieder geschlossen wurde.

## v.1.15.0

### Added

- Für neu hochgeladene Files wird automatisch ein Data Extraction Service verwendet, um Metadaten für jede Seite zu extrahieren. Diese beinhalten die Kategorien und Sprachen.
- Für bestehende Files kann der Data Extraction Service manuell über die Detailansicht eines Assets angestossen werden.
- Die Seitenklassifizierung kann manuell in der Detailansicht eines Assets angepasst werden.

### Changed

### Fixed

- Im Bearbeitungsmodus können Alterniativ-Ids nun direkt nach dem Ändern gespeichert werden.

## v1.14.0

### Added

### Changed

- Die Deatailansicht der Assets wurde neu gestaltet.
- Es wurden Perfomranceverbesserungen beim Laden der Geometrien vorgenommen.

### Fixed

- Der Sync von Ext nach Prod wurde verbessert. Die Workgroups werden jetzt nach Namen und nicht mehr nach Ids synchronisiert.
- Eine Default Workgroup "Sync" wurde erstellt, wenn die Workgroup von Ext auf Prod nicht existiert.

## v1.13.0

### Added

- Es wurden Workflows für die Bearbeitung von Assets eingeführt.
- Das Sync-Service wurde an die neuen Workflows angepasst.

### Changed

- Die Bearbeitungsseite der Assets wurde neu gestaltet.
- Die io/ts and fp/ts dependencies wurden weitgehend entfernt.

### Fixed

- Dateinamen werden ohne Id-Prefix angezeigt, dafür mit Seitenzahl.
- In der Datenbank wurden Tabellen und Felder entfernt, die nicht mehr benötigt werden.
- Files von Typ "Legal Files" werden nun auch vom OCR geparsed.

## v1.12.0

### Added

- Die Geometrien auf der Karte werden neu entsprechend ihrem Typ eingefärbt.
- Auf der Karte wird eine Legende angezeigt, die Geometrien nach Typ und Farbe darstellt.

### Changed

- Die Deployment-Konfiguration für die API besitzt nun Ressourcen-Limite,
  die das Hochladen von Dateien mit bis zu 2GB Grösse ermöglichen.

## v1.11.0

### Fixed

- Google Analytics werden jetzt korrekt eingebunden.

## v1.10.0

### Added

- Google Analytics werden neu verwendet, um die Nutzung der Applikation zu tracken.
- Es wurden neue Security Headers hinzugefügt.
- Die Position der Karte und der Suchergebnisse wird nun gespeichert und beim Neuladen der Seite wiederhergestellt.

### Changed

- Diverse Elemente wurden an das Design im Figma angepasst.
- Die maximale Dateigrösse, die hochgeladen werden kann, wurde auf 2GB erhöht.
- Der Text des Disclaimers wurde an den der anderen Applikationen angepasst.
- Die Darstellung der Filteroberfläche wurde dem Design in Figma angepasst.

### Fixed

## v1.9.0

### Added

- Die sgsId von Assets muss neu einzigartig sein.

### Changed

- Benutzer werden neu mit Vor- und Nachnamen angezeigt (nicht mehr mit E-Mail Adresse).
- Die Darstellung der Benutzer- und Arbeitsgruppenverwaltung wurde angepasst.
- Line Breaks wurden aus den Titeln von Assets entfernt.

### Fixed

- Kontakte in Assets, die unterschiedliche Rollen haben, können nun auch einzeln von einem Asset entfernt werden.
- Das Löschen von Assets führt nicht mehr zu einer Endlosschlaufe, wenn man auf die Kartenansicht zurückkehrt.
- Das Entfernen von Benutzer, die nicht mehr in der Cognito-Gruppe existieren, funktioniert nun korrekt.

## v1.8.0

### Added

- Benutzer, die nicht mehr in der entsprechenden Cognito-Gruppe existieren, werden nächtlich aus der Datenbank gelöscht
  und können sich nicht mehr einloggen.

### Changed

- Wenn man das Bearbeitungsformular eines Assets schliesst, landet man neu auf der Startseite der Applikation.
- Rätoromanisch wurde als Sprache entfernt.

### Fixed

- Alternativ-Ids im Bearbeitungsformular können nun korrekt bearbeiten werden.
- Bearbeitete Assets werden nun korrekt im UI angezeigt, ohne dass ein Neuladen der Seite notwendig ist.

## v1.7.0

### Added

- Assets können nun als Favoriten markiert und wiedergefunden werden
- Ein disclaimer wird auf der Startseite angezeigt
- Assets können gelöscht werden

### Changed

- Verweise sind nur noch zu Assets in derselben Workgroups möglich
- Die Hintergrundkarte kann weiter herausgezoomt werden

### Fixed

## v1.6.0

### Added

### Changed

### Fixed

- Asset Detailansicht bleibt nicht mehr bestehen nach einem Suchreset

## v1.5.0

### Added

- Anonymer Modus für view-assets
- Synchronisations-Service zwischen verschiedenen Instanzen prod, prod-extern, prod-view
- Dokumente für rechtliche Einwilligungen (_Legal Docs_) können nun separat von normalen Dateien
  hochgeladen und angezeigt werden. Diese Einwilligungen können zusätzlich mit einem Typ versehen werden,
  der die Art von Dokument wiederspiegelt.

### Changed

- Admins haben nun auf alle Arbeitsgruppen Leserechte anstatt Schreibrechte - für das Schreiben muss ein Admin sich der
  Arbeitsgruppe hinzufügen
- Der Button für Polygon-Filter ist nun links bei den restlichen Filtern
- Dependency Updates
- Existierende Dateien, welche mit `_LDoc.pdf` enden,
  wurden als rechtliche Einwilligung mit Typ `permissionForm` markiert.
- PDFs werden mit dem neuen [OCR Service](https://github.com/swisstopo/swissgeol-ocr) verarbeitet, um den Text zu
  extrahieren
- Sidebar und Header wurden entsprechend dem neuen UI/UX Konzept überarbeitet

### Fixed

- Benutzer mit Underscore in der Email können nun auch auf die Appliation zugreifen
- Die Trefferzahlen bei Filtern spiegeln nun die tatsächliche Anzahl der Treffer wieder - davor wurden nicht alle Werte
  beachtet
- Navigation der Applikation über vorwärts und rückwärts Buttons behält nun den Suchstatus bei
- Eine benutzerfreundliche Fehlermeldung wird angezeigt, wenn beim erstellen einer neuen Workgroup der Name bereits
  verwendet wird

## v1.4.0

### Added

- Suchfilter zeigen Anzahl Ergebnisse und sind inital verfügbar
- Mehrsprachigkeit von Assets
- Versionsnummer der Applikation wird angezeigt
- Direktauswahl von Assets ohne Suche
- Testing
- Regeneriere Elasticsearch Index via Admin Panel
- Einteilung von Assets in Arbeitsgruppen

### Changed

- UI Refactoring: Neuanordnung der Container
- UI Refactoring: Suchergebnisse als Tabelle
- Update Dependencies
- Bearbeitungsrechte werden auf Basis der Arbeitsgruppen vergeben anstatt global

### Fixed

- Error Handling
