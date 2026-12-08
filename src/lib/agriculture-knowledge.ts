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


export type RwandaCropHealthReference = {
  crop: string;
  issue: string;
  category: "disease" | "pest";
  observableClues: string[];
  lookAlikes: string[];
  saferManagement: string[];
  sourceUrls: string[];
  evidenceNote: string;
};

/**
 * Curated, cautious crop-health reference for AI triage.
 * It is an educational aid, not a diagnostic key or live outbreak register.
 * Never infer current district prevalence from these entries.
 */
export const RWANDA_CROP_HEALTH_REFERENCES: RwandaCropHealthReference[] = [
  {
    crop: "Maize (ibigori)",
    issue: "Maize streak disease",
    category: "disease",
    observableClues: ["yellow or pale streaks running lengthwise and parallel to the leaf midrib"],
    lookAlikes: ["nutrient deficiency", "herbicide injury", "other leaf stress"],
    saferManagement: ["Use certified healthy seed and locally recommended tolerant varieties.", "Inspect nearby plants and seek local extension confirmation if symptoms are widespread.", "Remove and safely dispose of clearly affected plants only where local extension guidance recommends it."],
    sourceUrls: ["https://uat-coremis.reb.rw/course/view.php?id=683"],
    evidenceNote: "REB learning material describes longitudinal yellow streaks; symptoms alone are not definitive."
  },
  {
    crop: "Maize (ibigori)",
    issue: "Fall armyworm (nkongwa idasanzwe)",
    category: "pest",
    observableClues: ["ragged chewing damage on young leaves", "feeding damage or holes around the whorl", "frass-like wet sawdust near the whorl; caterpillars may be present"],
    lookAlikes: ["hail or mechanical tearing", "other caterpillars", "leaf diseases"],
    saferManagement: ["Scout several plants across the field, especially the whorl, and record how many are affected.", "Use locally validated integrated pest management and seek an agronomist's advice before any pesticide decision.", "Avoid applying chemicals based only on leaf holes or a single photo."],
    sourceUrls: ["https://www.rab.gov.rw/fileadmin/user_upload/RAB/Publications/Reports/RAB_Annual_2023-24.pdf"],
    evidenceNote: "RAB's FY2023-24 report documents fall armyworm surveillance in visited sites; this is historical surveillance, not a live district alert."
  },
  {
    crop: "Banana (ibitoki)",
    issue: "Banana Xanthomonas wilt (BXW)",
    category: "disease",
    observableClues: ["premature yellowing or wilting", "internal fruit discoloration or uneven ripening may be reported", "male bud or flower symptoms may be present"],
    lookAlikes: ["water stress", "other wilts", "physical damage"],
    saferManagement: ["Treat suspected BXW as urgent and contact the sector/district agronomist or RAB extension service promptly.", "Avoid moving planting material or tools from a suspect mat to healthy plants.", "Follow official local instructions for tool disinfection, male-bud management and handling/removal of infected mats."],
    sourceUrls: ["https://www.rab.gov.rw/1-1/news-details/rab-conducts-banana-xanthomonas-wilt-control-campaign", "https://www.rema.gov.rw/rema_doc/LVEMP/IPM_Latest%20Version-2.pdf"],
    evidenceNote: "RAB has published BXW control guidance; field confirmation and locally directed sanitation are important."
  },
  {
    crop: "Banana (ibitoki)",
    issue: "Banana bunchy top disease (BBTD)",
    category: "disease",
    observableClues: ["narrow, upright, crowded leaves forming a bunchy top", "stunted growth; dark green streaking may be visible on leaf veins or petioles"],
    lookAlikes: ["nutrient stress", "drought", "other causes of stunting or distorted leaves"],
    saferManagement: ["Do not use suckers from a suspect plant.", "Photograph the whole plant and close-ups of leaf veins, then request confirmation from an extension officer.", "Do not transport suspect planting material between farms."],
    sourceUrls: ["https://www.rab.gov.rw/fileadmin/user_upload/RAB/Publications/Reports/RAB_Annual_2023-24.pdf"],
    evidenceNote: "RAB FY2023-24 reported BBTD surveillance in multiple provinces; that report does not establish today's distribution."
  },
  {
    crop: "Irish potato (ibirayi)",
    issue: "Late blight",
    category: "disease",
    observableClues: ["rapidly enlarging dark or water-soaked leaf lesions", "pale or whitish growth may appear at lesion edges in humid conditions", "stems or tubers may also be affected"],
    lookAlikes: ["early blight", "bacterial diseases", "frost or other leaf injury"],
    saferManagement: ["Inspect the underside of leaves and several plants, including the edge of the affected patch.", "Avoid moving potentially infected foliage or tubers to other fields.", "Seek prompt local agronomist guidance because outbreaks can progress quickly; use only locally registered, label-compliant controls if advised."],
    sourceUrls: ["https://www.rema.gov.rw/rema_doc/LVEMP/IPM_Latest%20Version-2.pdf"],
    evidenceNote: "Rwanda IPM guidance lists potato late blight among important crop-health problems."
  },
  {
    crop: "Irish potato (ibirayi)",
    issue: "Bacterial wilt",
    category: "disease",
    observableClues: ["wilting that may occur while leaves remain green", "vascular browning or bacterial ooze may be observed by trained assessors"],
    lookAlikes: ["water stress", "root damage", "other vascular wilts"],
    saferManagement: ["Use certified clean seed and avoid saving tubers from suspect fields.", "Clean soil from tools and footwear before moving between fields.", "Seek local confirmation and follow rotation and field hygiene advice; do not compost suspect plants or tubers without guidance."],
    sourceUrls: ["https://www.rema.gov.rw/rema_doc/LVEMP/IPM_Latest%20Version-2.pdf"],
    evidenceNote: "Rwanda IPM reference lists bacterial wilt as a potato constraint; wilting alone is not diagnostic."
  },
  {
    crop: "Cassava (imyumbati)",
    issue: "Cassava mosaic disease",
    category: "disease",
    observableClues: ["mosaic pattern of light and dark green or yellow patches on leaves", "leaf distortion and reduced leaf size", "stunted plants may occur"],
    lookAlikes: ["nutrient deficiency", "mite or insect injury", "herbicide damage"],
    saferManagement: ["Use clean, healthy planting cuttings from a trusted source.", "Do not distribute cuttings from plants suspected of virus symptoms.", "Ask an extension officer to inspect the crop and advise on locally suitable resistant varieties and sanitation."],
    sourceUrls: ["https://www.rema.gov.rw/rema_doc/LVEMP/IPM_Latest%20Version-2.pdf"],
    evidenceNote: "Rwanda IPM guidance identifies cassava mosaic disease and emphasizes clean planting material and resistant varieties."
  },
  {
    crop: "Beans (ibishyimbo)",
    issue: "Anthracnose / bacterial blight / root rot complex",
    category: "disease",
    observableClues: ["leaf, stem or pod spots; lesions may have different shapes and margins", "seedling damping-off or root discoloration may occur with root rot"],
    lookAlikes: ["angular leaf spot", "insect feeding", "sun scorch", "waterlogging or nutrient stress"],
    saferManagement: ["Use clean certified seed where available and avoid seed from visibly diseased plants.", "Rotate with non-legume crops and maintain field hygiene.", "Have leaves, pods and roots examined before choosing a disease-specific treatment."],
    sourceUrls: ["https://www.rema.gov.rw/rema_doc/LVEMP/IPM_Latest%20Version-2.pdf", "https://www.rfa.rw/fileadmin/user_upload/RFA/Publications/6.OTHERS/FIP_PRODAR_PEST_MGT_PLAN__V31.pdf"],
    evidenceNote: "Rwanda IPM materials list several important bean diseases; a broad symptom description cannot distinguish them reliably."
  },
  {
    crop: "Tomato (inyanya)",
    issue: "Early blight / late blight symptom group",
    category: "disease",
    observableClues: ["leaf spots or blighting, sometimes progressing from older foliage", "late blight may show rapidly expanding water-soaked dark lesions under humid conditions"],
    lookAlikes: ["bacterial spot", "Septoria leaf spot", "nutrient stress", "sunscald"],
    saferManagement: ["Photograph both leaf surfaces and the whole plant; note how quickly lesions are spreading.", "Avoid overhead watering where practical and reduce prolonged leaf wetness.", "Seek local diagnosis before selecting a control because early and late blight require different assessment."],
    sourceUrls: ["https://www.rema.gov.rw/rema_doc/LVEMP/IPM_Latest%20Version-2.pdf"],
    evidenceNote: "Rwanda IPM reference lists early and late blight in tomato; visual symptoms overlap with other problems."
  },
  {
    crop: "Mango (imyembe)",
    issue: "Mango mealybug",
    category: "pest",
    observableClues: ["small soft-bodied insects with white waxy or cotton-like covering", "sticky honeydew or sooty mould may accompany heavy infestation"],
    lookAlikes: ["scale insects", "white fungal growth", "dust or residue"],
    saferManagement: ["Inspect young shoots, leaf undersides, branches and fruit clusters.", "Avoid moving infested plant material between farms.", "Ask local extension services about current integrated management advice; do not apply an unverified chemical mixture."],
    sourceUrls: ["https://www.fao.org/rwanda/news/detail/MINAGRI-launched-a-campaign-to-eradicate-mango-mealybugs/en"],
    evidenceNote: "FAO reported a MINAGRI/FAO integrated management campaign in Rwanda in June 2024; this is not a live pest alert."
  }
];

export function getRwandaCropHealthContext(): string {
  return [
    "Rwanda crop-health reference (curated educational context; not a live outbreak map or a diagnostic key):",
    ...RWANDA_CROP_HEALTH_REFERENCES.map((entry) => [
      `- Crop: ${entry.crop}; issue: ${entry.issue}; category: ${entry.category}.`,
      `  Observable clues: ${entry.observableClues.join("; ")}.`,
      `  Look-alikes: ${entry.lookAlikes.join("; ")}.`,
      `  Safer management: ${entry.saferManagement.join(" ")}`,
      `  Evidence note: ${entry.evidenceNote}`,
      `  References: ${entry.sourceUrls.join(" | ")}`,
    ].join("\\n")),
    "Use entries only when crop and visible clues are compatible. A match is a possibility, never a confirmed diagnosis. State what evidence is missing and ask for additional views or local inspection.",
    "Do not infer current outbreak status, disease prevalence, or district-specific risk from these historical/general references. Never generate pesticide names, rates, mixtures, or treatment schedules from this knowledge base.",
  ].join("\n");
}
