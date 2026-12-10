/* Simulated data for the CDF-LGMIS prototype. Every person, company, project, amount and
   reference is fictional and generated from a fixed seed. Council names and regions are real;
   constituency counts per council and coordinates are approximate. */
(function (root) {
  var CDF = root.CDF = root.CDF || {};
  function rng(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
  var COUNCILS = [
    ["CHI","Chitipa District Council","District","N",-9.70,33.27,3],["KAR","Karonga District Council","District","N",-9.93,33.93,6],["RUM","Rumphi District Council","District","N",-11.02,33.86,4],
    ["MZI","Mzimba District Council","District","N",-11.90,33.60,13],["NKB","Nkhata Bay District Council","District","N",-11.60,34.30,6],["LIK","Likoma District Council","District","N",-12.06,34.73,1],
    ["MZC","Mzuzu City Council","City","N",-11.46,34.02,3],
    ["KAS","Kasungu District Council","District","C",-13.03,33.48,10],["KAM","Kasungu Municipal Council","Municipal","C",-13.04,33.47,1],["NKK","Nkhotakota District Council","District","C",-12.93,34.30,6],
    ["NTI","Ntchisi District Council","District","C",-13.37,34.00,4],["DOW","Dowa District Council","District","C",-13.65,33.94,9],["SAL","Salima District Council","District","C",-13.78,34.46,7],
    ["LLD","Lilongwe District Council","District","C",-14.05,33.65,21],["LLC","Lilongwe City Council","City","C",-13.96,33.79,9],["MCH","Mchinji District Council","District","C",-13.80,32.90,7],
    ["DED","Dedza District Council","District","C",-14.38,34.33,10],["NTU","Ntcheu District Council","District","C",-14.82,34.64,8],
    ["MAN","Mangochi District Council","District","S",-14.48,35.26,14],["MAT","Mangochi Town Council","Town","S",-14.47,35.27,1],["MAC","Machinga District Council","District","S",-14.97,35.52,9],
    ["ZOD","Zomba District Council","District","S",-15.40,35.38,8],["ZOC","Zomba City Council","City","S",-15.39,35.32,2],["CHZ","Chiradzulu District Council","District","S",-15.70,35.18,5],
    ["BTD","Blantyre District Council","District","S",-15.62,35.05,7],["BTC","Blantyre City Council","City","S",-15.79,35.01,8],["MWA","Mwanza District Council","District","S",-15.60,34.52,2],
    ["THY","Thyolo District Council","District","S",-16.07,35.14,9],["LUC","Luchenza Municipal Council","Municipal","S",-16.01,35.31,1],["MUL","Mulanje District Council","District","S",-16.03,35.50,10],
    ["PHA","Phalombe District Council","District","S",-15.80,35.65,6],["CHK","Chikwawa District Council","District","S",-16.03,34.80,7],["NSA","Nsanje District Council","District","S",-16.92,35.26,4],
    ["BAL","Balaka District Council","District","S",-14.99,34.96,6],["NEN","Neno District Council","District","S",-15.40,34.65,2]
  ];
  var REGIONS = { N: "Northern Region", C: "Central Region", S: "Southern Region" };
  var SUFFIX = ["North","South","East","West","Central","North East","North West","South East","South West","Central East","Central West","North Central","South Central","East Central","West Central","Lakeshore","Highlands","Rural North","Rural South","Rural East","Rural West","Boma"];
  var DESIGNS = [
    { id: "D-SCH2", name: "Two-classroom school block", sector: "Education", cost: 95000000 },
    { id: "D-THSE", name: "Teachers' house", sector: "Education", cost: 45000000 },
    { id: "D-HPST", name: "Health post", sector: "Health", cost: 120000000 },
    { id: "D-U5SH", name: "Under-five clinic shelter", sector: "Health", cost: 55000000 },
    { id: "D-BORE", name: "Borehole with hand pump", sector: "Water", cost: 12000000 },
    { id: "D-PIPE", name: "Piped water extension (per km)", sector: "Water", cost: 38000000 },
    { id: "D-CULV", name: "Culvert bridge", sector: "Roads and bridges", cost: 150000000 },
    { id: "D-ROAD", name: "Feeder road rehabilitation (per km)", sector: "Roads and bridges", cost: 80000000 },
    { id: "D-MKT", name: "Market shed", sector: "Markets", cost: 60000000 },
    { id: "D-IRR", name: "Small-scale irrigation scheme", sector: "Agriculture", cost: 110000000 },
    { id: "D-YTH", name: "Youth and sports ground", sector: "Youth and sports", cost: 40000000 }
  ];
  var BOQ_SPLIT = [["Preliminaries", 0.08], ["Substructure", 0.18], ["Superstructure", 0.30], ["Roofing", 0.16], ["Finishes", 0.14], ["External works", 0.09], ["Contingency", 0.05]];
  var FIRST = ["Chikondi","Mphatso","Tiyamike","Chisomo","Kondwani","Thokozani","Limbani","Madalitso","Yamikani","Dalitso","Tawonga","Chimwemwe","Pemphero","Mayeso","Takondwa","Wezi","Lusungu","Tadala","Khumbo","Zikomo","Temwani","Chifundo","Mwayi","Alinafe","Kettie","Grace","James","Peter","Esther","Martha","Joseph","Ruth"];
  var LAST = ["Banda","Phiri","Mwale","Chirwa","Gondwe","Nyirenda","Kumwenda","Mbewe","Tembo","Moyo","Kachingwe","Chisale","Kalua","Mkandawire","Nkhoma","Msiska","Chavula","Jere","Ngwira","Kamanga","Mhango","Lungu","Zulu","Kaunda","Sichinga","Munthali"];
  var CO_A = ["Nyika","Mulanje Peak","Shire Valley","Lakeview","Chambo","Kapiri","Dzalanyama","Mapalo","Tsogolo","Kuwala","Umodzi","Chilungamo","Mudzi","Linga","Mphamvu","Kasupe","Zitsanzo","Bwalo","Dambo","Mtsinje"];
  var CO_B = ["Builders","Construction","Civil Works","Engineering","Contractors","Enterprises","Building Services","Infrastructure"];
  function pad(n, w) { n = String(n); while (n.length < w) n = "0" + n; return n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1, 2) + "-" + pad(d.getDate(), 2); }
  function addDays(s, n) { var d = new Date(s + "T09:00:00"); d.setDate(d.getDate() + n); return iso(d); }

  CDF.seed = function (today) {
    var R = rng(20261209), pick = function (a) { return a[Math.floor(R() * a.length)]; }, int = function (a, b) { return a + Math.floor(R() * (b - a + 1)); };
    today = today || iso(new Date());
    var S = { meta: { version: 1, seededOn: today, simulated: true, fiscalYear: "2026/27" }, regions: {}, councils: {}, constituencies: {}, wards: {}, designs: {}, suppliers: {}, persons: {}, users: {},
      needs: {}, projects: {}, appraisals: {}, cases: {}, bids: {}, contracts: {}, inspections: {}, certificates: {}, payments: {}, releases: {}, documents: {}, workspaces: {}, posts: {},
      grievances: {}, notifications: {}, psip: {}, revenue: {}, transfers: {}, beneficiaries: {}, flagReviews: {}, audit: {}, ledger: [] };
    Object.keys(REGIONS).forEach(function (k) { S.regions[k] = { id: k, name: REGIONS[k] }; });
    DESIGNS.forEach(function (d) { S.designs[d.id] = { id: d.id, name: d.name, sector: d.sector, unitCost: d.cost, boq: BOQ_SPLIT.map(function (b) { return { item: b[0], share: b[1] }; }) }; });
    var person = function (role, council) {
      var id = "P" + pad(Object.keys(S.persons).length + 1, 5);
      S.persons[id] = { id: id, name: pick(FIRST) + " " + pick(LAST), phone: "+265 99" + int(1000000, 9999999), nationalIdHash: CDF.hash ? CDF.hash("SIM-NID-" + id) : id, role: role || "", councilId: council || "" };
      return id;
    };
    COUNCILS.forEach(function (c) {
      S.councils[c[0]] = { id: c[0], name: c[1], type: c[2], regionId: c[3], lat: c[4], lng: c[5], pilot: (root.CDF_CONFIG && root.CDF_CONFIG.pilotCouncils || []).indexOf(c[0]) >= 0 };
      var base = c[1].replace(/ (District|City|Municipal|Town) Council/, function (m, t) { return t === "District" ? "" : " " + t; });
      for (var i = 0; i < c[6]; i++) {
        var id = c[0] + "-" + pad(i + 1, 2);
        var nm = c[6] === 1 ? base : base + " " + SUFFIX[i];
        S.constituencies[id] = { id: id, councilId: c[0], name: nm, ceilingProjects: 3000000000, ceilingBursaries: 500000000, ceilingLoans: 750000000, ceilingSports: 250000000, ceilingManagement: 500000000,
          lat: c[4] + (R() - 0.5) * 0.5, lng: c[5] + (R() - 0.5) * 0.4 };
        for (var w = 1; w <= 3; w++) { var wid = id + "-W" + w; S.wards[wid] = { id: wid, constituencyId: id, name: nm + " Ward " + w, vdcs: [nm.split(" ")[0] + " VDC " + w + "A", nm.split(" ")[0] + " VDC " + w + "B"] }; }
      }
      // PSIP, revenue and transfers (simulated)
      var np = int(2, 5);
      for (var p = 0; p < np; p++) {
        var pid = "PSIP-" + c[0] + "-" + pad(p + 1, 2), dz = pick(DESIGNS);
        S.psip[pid] = { id: pid, councilId: c[0], title: dz.name + " (" + base.trim() + " " + pick(["phase 1","phase 2","rehabilitation","expansion"]) + ")", sector: dz.sector, funder: pick(["Government of Malawi","Development partner","Government of Malawi","Joint financing"]), approvedBudget: dz.cost * int(3, 12), spentToDate: 0, status: pick(["Ongoing","Ongoing","Planned","Completed"]), lat: c[4] + (R() - 0.5) * 0.4, lng: c[5] + (R() - 0.5) * 0.3 };
        S.psip[pid].spentToDate = Math.round(S.psip[pid].approvedBudget * (S.psip[pid].status === "Planned" ? 0 : R() * 0.9));
      }
      var city = c[2] !== "District";
      var months = ["Apr","May","Jun","Jul","Aug","Sep","Oct","Nov"];
      S.revenue[c[0]] = { councilId: c[0], months: months, sources: {
        "Property rates": months.map(function () { return city ? int(150, 900) * 1e6 : int(5, 30) * 1e6; }),
        "Market fees": months.map(function () { return int(8, 60) * 1e6; }),
        "Business licences": months.map(function () { return int(4, 40) * 1e6; }),
        "Other fees and charges": months.map(function () { return int(2, 20) * 1e6; }) },
        annualTarget: city ? int(9000, 16000) * 1e6 : int(800, 2400) * 1e6 };
      var nCons = c[6];
      S.transfers[c[0]] = { councilId: c[0], "CDF (all components)": nCons * 5000000000, "District Development Fund": int(800, 2500) * 1e6, "General Resource Fund": int(900, 3000) * 1e6, "Sector devolved funds": int(2500, 9000) * 1e6,
        released: { "CDF (all components)": Math.round(nCons * 5000000000 * (0.10 + R() * 0.12)), "District Development Fund": int(200, 900) * 1e6, "General Resource Fund": int(300, 1500) * 1e6, "Sector devolved funds": int(900, 4000) * 1e6 } };
    });
    // suppliers
    for (var s = 1; s <= 70; s++) {
      var sid = "SUP" + pad(s, 3), reg = pick(["N", "C", "S"]);
      var d1 = person("Director"), d2 = person("Director");
      S.suppliers[sid] = { id: sid, name: pick(CO_A) + " " + pick(CO_B) + " (" + ["Ltd","Ltd","Enterprises"][s % 3] + ")", regionId: reg, ppdaReg: "PPDA-SIM-" + pad(1000 + s, 5), tpin: "SIM" + pad(int(10000000, 99999999), 8),
        directors: [d1, d2], phone: "+265 88" + int(1000000, 9999999), address: "Plot " + int(1, 400) + ", " + pick(["Area 47","Area 25","Chichiri","Limbe","Katoto","Chinsapo","Mangochi Rd","Zomba Rd"]),
        bankAccount: "SIMBANK-" + pad(int(100000, 999999), 6), bankChangedOn: addDays(today, -int(120, 900)), verified: true, debarred: false };
    }
    // deliberate red-flag cases for demonstrations
    S.suppliers.SUP002.directors[0] = S.suppliers.SUP001.directors[0]; S.suppliers.SUP002.phone = S.suppliers.SUP001.phone;
    S.suppliers.SUP003.address = S.suppliers.SUP001.address;
    S.suppliers.SUP005.bankChangedOn = addDays(today, -6); S.suppliers.SUP005.bankAccount = "SIMBANK-NEW-55501";
    // demo users (one per role, pilot councils)
    var U = [["u-citizen","Citizen","citizen","KAR"],["u-vdc","VDC secretary","vdc","KAR"],["u-pmc","PMC chairperson","pmc","KAR"],["u-pos","Point of Service operator","pos","KAR"],["u-cdfc","CDF Committee chair","cdfc","KAR"],
      ["u-dpd","Director of Planning and Development","dpd","KAR"],["u-eng","Works engineer","engineer","KAR"],["u-dpw","Director of Public Works","dpw","KAR"],["u-pdu","Procurement officer (PDU)","pdu","KAR"],["u-ipdc","IPDC chair","ipdc","KAR"],
      ["u-fin","Finance officer","finance","KAR"],["u-ia","Internal auditor","auditor","KAR"],["u-co","Controlling Officer (DC)","co","KAR"],["u-rec","Records officer","records","KAR"],["u-reg","Regional verification officer","regional","N"],
      ["u-nlgfc","NLGFC desk officer","nlgfc","*"],["u-molg","MoLGUC manager","molg","*"],["u-nao","National Audit Office auditor","nao","*"],["u-acb","ACB investigator","acb","*"],["u-sup","Contractor (Nyika Builders)","contractor","SUP001"],["u-exp","Expert / scholar (university)","expert","*"],["u-admin","System administrator","admin","*"],["u-me","Monitoring and evaluation officer","me","KAR"]];
    U.forEach(function (u) { var pid = person(u[2], u[3]); S.users[u[0]] = { id: u[0], title: u[1], role: u[2], scope: u[3], personId: pid, name: S.persons[pid].name }; });
    S.suppliers.SUP001.name = "Nyika Builders (Ltd)";
    return S;
  };
  CDF.SEED_PARTS = { DESIGNS: DESIGNS, pick: null, addDays: addDays, iso: iso, pad: pad, rng: rng, FIRST: FIRST, LAST: LAST };
  if (typeof module !== 'undefined') module.exports = CDF;
})(typeof window !== 'undefined' ? window : globalThis);
