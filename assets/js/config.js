/* CDF-LGMIS prototype configuration.
   mode: "auto"   = use the PHP API if it answers at apiBase, otherwise run fully in the browser
         "local"  = always run in the browser (GitHub Pages, file://, UAT artifact)
         "server" = always use the PHP API (Apache / Linux server with SQLite) */
window.CDF_CONFIG = {
  mode: "auto",
  apiBase: "api/index.php",
  ussdCode: "*384*2026#",
  appName: "CDF-LGMIS",
  fiscalYear: "2026/27",
  currency: "MWK",
  pilotCouncils: ["KAR", "DED", "ZOD"],
  rules: {
    geofenceMetres: 200,
    inspectionWindowDays: 14,
    threeWayTolerance: 0.005,
    variationLimit: 0.10,
    approvalSlaDays: 5,
    bankChangeCoolOffDays: 30,
    boqOutlierPct: 0.25,
    progressPaymentGapPct: 15,
    duplicateRadiusMetres: 500,
    splitTenderWindowDays: 90,
    splitTenderCount: 3,
    advanceCapPct: 0.20,
    thresholds: [
      { max: 50000000, method: "Request for quotations" },
      { max: 500000000, method: "National competitive bidding (restricted)" },
      { max: 1e18, method: "Open national competitive bidding" }
    ],
    ppdaNoObjectionAbove: 500000000
  }
};
