/**
 * Rwanda crop-season reference for AKEBO AI.
 *
 * This is broad national background, not a district-level planting prescription.
 * Seasonal timing varies with rainfall, altitude, irrigation, marshland access and
 * official season guidance. Always ask the farmer for district/sector and water access
 * before suggesting field operations.
 *
 * References:
 * - NISR, CFSVA Rwanda (2018): https://www.statistics.gov.rw/sites/default/files/documents/2025-01/CFSVA_2018_.pdf
 * - MINAGRI, Nutrition Sensitive Agriculture Mainstreaming Guideline:
 *   https://www.minagri.gov.rw/fileadmin/user_upload/Minagri/Publications/Policies_and_strategies/Nutrition_Sensitive_Agriculture_Mainstreaming_Guideline_FINAL.pdf
 */

export type RwandaCropSeason = {
  code: "A" | "B" | "C";
  name: string;
  typicalWindow: string;
  focus: string;
  caveat: string;
};

export const RWANDA_CROP_SEASONS: RwandaCropSeason[] = [
  {
    code: "A",
    name: "Season A (Umuhindo)",
    typicalWindow: "September to February",
    focus: "Main rainy-season crop cycle in many parts of Rwanda; planting commonly begins around September–October.",
    caveat: "Actual onset and end of rains differ by district and year.",
  },
  {
    code: "B",
    name: "Season B (Itumba)",
    typicalWindow: "March to July",
    focus: "Second main crop cycle; land preparation and planting commonly begin around February–April.",
    caveat: "Planting and harvest dates vary by crop, altitude and local rainfall.",
  },
  {
    code: "C",
    name: "Season C (Impeshyi)",
    typicalWindow: "Generally July to September in marshlands and irrigated areas",
    focus: "A smaller, location-dependent cycle that relies more on marshland water management or irrigation.",
    caveat: "Do not assume Season C is suitable for rain-fed upland fields.",
  },
];

export function getRwandaCropSeasonContext(): string {
  return [
    "Rwanda seasonal agriculture reference (general planning background; not a live forecast):",
    ...RWANDA_CROP_SEASONS.map(
      (season) =>
        `- ${season.name}: ${season.typicalWindow}. ${season.focus} Caution: ${season.caveat}`,
    ),
    "Use these as broad reference windows only. Do not infer that planting is currently safe or recommend an exact planting date from the month alone.",
    "Before giving a crop calendar recommendation, consider the farmer's district/sector, altitude if known, rain-fed versus irrigated or marshland production, crop and variety, planting date, and current local rainfall information.",
    "If current rainfall or official district guidance is unavailable, say so and recommend confirming with the sector/district agronomist or current MINAGRI/RAB guidance.",
  ].join("\n");
}
