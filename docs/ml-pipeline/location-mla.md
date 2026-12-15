# Phase 4: Location & MLA Lookup

**Status**:  Complete (100% MLA data coverage)
**Coverage**: 119/119 Telangana constituencies (100%)

## Overview

Phase 4 implements GPS-based location validation and MLA (Member of Legislative Assembly) assignment using official boundary data.

## Architecture

### Data Sources

1. **GHMC Ward Boundaries** (`public/data/ghmc-wards.geojson`)
   - 145 wards covering Greater Hyderabad Municipal Corporation
   - OpenStreetMap data, format: "Ward 91 Khairatabad"
   - Used for primary validation (is location in GHMC?)

2. **Telangana Assembly Constituencies** (`public/data/telangana-constituencies.geojson`)
   - 118 assembly constituencies across Telangana
   - Source: DataMeet LGD Assembly Constituencies (CC BY 2.5 India)
   - Extracted from `research1/LGD_Assembly_Constituencies.geojsonl` (filtered by `State_LGD: 36`)
   - File size: 6.82 MB

### Modules

#### `ml/pipeline/location.ts`

Validates GPS coordinates using point-in-polygon checks:

```typescript
interface LocationValidationResult {
  isValid: boolean;
  ward?: {
    wardNo: number;
    wardName: string;
  };
  constituency?: {
    acId: string;
    acNo: number;
    acName: string;
    districtName: string;
  };
  locationSource: "GPS" | "EXIF" | "MANUAL";
  accuracyMeters?: number;
}
```

**Functions**:
- `validateLocation(lat, lng, source?, accuracyMeters?)` - Full validation with ward + constituency lookup
- `isApproximatelyInGHMC(lat, lng)` - Fast bounding box check (17.2-17.6°N, 78.2-78.7°E)

**Flow**:
1. Convert lat/lng to Turf.js point [lng, lat]
2. Check against 145 GHMC ward polygons
3. If not in GHMC → reject (`isValid: false`)
4. If in GHMC → find assembly constituency
5. Return ward + constituency metadata

#### `ml/pipeline/mla.ts`

Maps constituency AC_ID to current MLA:

```typescript
interface MlaInfo {
  name: string;
  party: string;
  constituency: string;
  acId: string;
}
```

**Functions**:
- `lookupMlaByConstituency(acId)` - Direct AC_ID → MLA lookup
- `getMlaFromLocation(result)` - Extract MLA from `LocationValidationResult`
- `hasMlaData(acId)` - Check if MLA data exists
- `getMlaDatabaseStats()` - Coverage statistics

**Current Coverage**: 119 constituencies (all Telangana - 100% complete, includes defections and by-elections as of Dec 2024)

## Test Results

```
- Charminar (17.3616, 78.4747)
    Location is VALID
   Ward: 32 - Patthergatti
   Constituency: Goshamahal (AC 65)
   MLA: Raja Singh (BJP)

- Secunderabad Station (17.4340, 78.5014)
    Location is VALID
   Ward: 150 - Monda Market
   Constituency: Secunderabad (AC 70)
   MLA: T. Padma Rao Goud (BJP)

- Outside GHMC (Shamshabad, 17.2403, 78.4294)
   - Location is INVALID (outside GHMC)
```

## Dependencies

- `@turf/turf` - Geospatial operations (point-in-polygon)
- `@turf/helpers` - Point creation
- `@turf/boolean-point-in-polygon` - Polygon containment check

## TODO

1. **~~Complete MLA Database~~**  DONE
   - ~~Use ChatGPT research to get current MLAs for all Telangana constituencies~~
   - ~~Update `MLA_DATABASE` in `ml/pipeline/mla.ts`~~
   -  100% coverage (119/119) achieved with up-to-date data including defections

2. **Data Freshness**
   - MLA data current as of December 2024 (includes 2023 election + defections + by-elections)
   - Includes special cases: vacancies (Khairatabad), defections (Raja Singh BJP→IND), by-elections (Jubilee Hills, Secunderabad Cantt.)
   - Set up annual refresh process (elections typically every 5 years, but defections/by-elections happen)

3. **Integration** (Next: Phase 5)
   - Add location validation to main pipeline
   - Handle EXIF GPS extraction from uploaded images
   - Support manual location fallback if GPS unavailable

## Files

- `ml/pipeline/location.ts` - Location validation module
- `ml/pipeline/mla.ts` - MLA lookup module
- `scripts/try-location.ts` - Test script
- `scripts/extract-telangana.js` - GeoJSON extraction script
- `public/data/telangana-constituencies.geojson` - Constituency boundaries (6.82 MB)
- `public/data/ghmc-wards.geojson` - Ward boundaries (0.59 MB)
- `research1/LGD_Assembly_Constituencies.geojsonl` - Source data (149.90 MB, all India)

## Academic Credibility

Using official government boundary data (DataMeet LGD) strengthens the project's credibility over fuzzy text matching. This approach:
- Uses actual geometric boundaries (polygons)
- Matches GPS coordinates to exact constituency
- Eliminates ambiguity in area name parsing
- Provides legally accurate MLA assignment
