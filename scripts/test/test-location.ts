import {
  validateLocation,
  isApproximatelyInGHMC,
} from "../../ml/pipeline/location";
import { getMlaFromLocation, getMlaDatabaseStats } from "../../ml/pipeline/mla";

const TEST_LOCATIONS = [
  { name: "Charminar", lat: 17.3616, lng: 78.4747 },
  { name: "Gachibowli DLF", lat: 17.4435, lng: 78.3772 },
  { name: "Secunderabad Station", lat: 17.434, lng: 78.5014 },
  { name: "Jubilee Hills Check Post", lat: 17.4239, lng: 78.4138 },
  { name: "Uppal", lat: 17.4065, lng: 78.559 },
  { name: "Kukatpally", lat: 17.4849, lng: 78.4138 },
  { name: "Outside GHMC (Shamshabad)", lat: 17.2403, lng: 78.4294 },
];

console.log("  Testing Location & MLA Lookup (Phase 4)\n");
console.log("=".repeat(80));

const stats = getMlaDatabaseStats();
console.log("\n- MLA Database Coverage:");
console.log(`   Total constituencies: ${stats.totalConstituencies}`);
console.log(`   Populated: ${stats.populatedConstituencies}`);
console.log(`   Missing: ${stats.missingConstituencies}`);
console.log(`   Coverage: ${stats.coveragePercent}%`);
console.log();

for (const loc of TEST_LOCATIONS) {
  console.log("=".repeat(80));
  console.log(`\n- Testing: ${loc.name} (${loc.lat}, ${loc.lng})`);

  const inBBox = isApproximatelyInGHMC(loc.lat, loc.lng);
  console.log(`   Bounding box check: ${inBBox ? "- Inside" : "- Outside"}`);

  const result = validateLocation(loc.lat, loc.lng, "GPS", 10);

  if (result.isValid) {
    console.log(`    Location is VALID (inside GHMC)`);
    console.log(`   Ward: ${result.ward?.wardNo} - ${result.ward?.wardName}`);

    if (result.constituency) {
      console.log(
        `   Constituency: ${result.constituency.acName} (AC ${result.constituency.acNo})`,
      );
      console.log(`   District: ${result.constituency.districtName}`);
      console.log(`   AC_ID: ${result.constituency.acId}`);

      // Try to lookup MLA
      const mla = getMlaFromLocation(result);
      if (mla) {
        console.log(`    MLA: ${mla.name} (${mla.party})`);
      } else {
        console.log(`  -  MLA data not available for this constituency`);
      }
    } else {
      console.log(`  -  Constituency not found (might be outside Telangana)`);
    }
  } else {
    console.log(`   - Location is INVALID (outside GHMC)`);
  }

  console.log();
}

console.log("=".repeat(80));
console.log("\n- Location validation test complete!");
console.log("\n- Next steps:");
console.log("   1. Run ChatGPT research to get all 118 Telangana MLA names");
console.log("   2. Populate MLA_DATABASE in ml/pipeline/mla.ts");
console.log("   3. Integrate location validation into main pipeline");
