import type { LocationValidationResult } from "./location";

export interface MlaInfo {
  name: string;
  party: "INC" | "BRS" | "BJP" | "AIMIM" | "CPI" | "IND" | "VACANT";
  constituency: string;
  acId: string;
}

interface MlaRecord {
  name: string;
  party: "INC" | "BRS" | "BJP" | "AIMIM" | "CPI" | "IND" | "VACANT";
  constituency: string;
}

const MLA_DATABASE: Record<string, MlaRecord> = {
  "36001": { name: "Palvai Harish Babu", party: "BJP", constituency: "Sirpur" },
  "36002": { name: "Gaddam Vivek Venkatswamy", party: "INC", constituency: "Chennur" },
  "36003": { name: "Gaddam Vinod", party: "INC", constituency: "Bellampalli" },
  "36004": { name: "Kokkirala Premsagar Rao", party: "INC", constituency: "Mancherial" },
  "36005": { name: "Kova Laxmi", party: "BRS", constituency: "Asifabad" },
  "36006": { name: "Vedma Bhojju", party: "INC", constituency: "Khanapur" },
  "36007": { name: "Payal Shanker", party: "BJP", constituency: "Adilabad" },
  "36008": { name: "Anil Jadhav", party: "BRS", constituency: "Boath" },
  "36009": { name: "Alleti Maheshwar Reddy", party: "BJP", constituency: "Nirmal" },
  "36010": { name: "Pawar Ramarao Patel", party: "BJP", constituency: "Mudhole" },
  "36011": { name: "Paidi Rakesh Reddy", party: "BJP", constituency: "Armur" },
  "36012": { name: "P. Sudarshan Reddy", party: "INC", constituency: "Bodhan" },
  "36013": { name: "Thota Laxmi Kantha Rao", party: "INC", constituency: "Jukkal" },
  "36014": { name: "Pocharam Srinivas Reddy", party: "INC", constituency: "Banswada" },
  "36015": { name: "K. Madan Mohan Rao", party: "INC", constituency: "Yellareddy" },
  "36016": { name: "Katipally Venkata Ramana Reddy", party: "BJP", constituency: "Kamareddy" },
  "36017": { name: "Dhanpal Suryanarayana Gupta", party: "BJP", constituency: "Nizamabad Urban" },
  "36018": { name: "Rekulapally Bhoopathi Reddy", party: "INC", constituency: "Nizamabad Rural" },
  "36019": { name: "Vemula Prashanth Reddy", party: "BRS", constituency: "Balkonda" },
  "36020": { name: "Kalvakuntla Sanjay", party: "BRS", constituency: "Koratla" },
  "36021": { name: "Dr. M. Sanjay Kumar", party: "INC", constituency: "Jagtial" },
  "36022": { name: "Adluri Laxman Kumar", party: "INC", constituency: "Dharmapuri" },
  "36023": { name: "Makkan Singh Raj Thakur", party: "INC", constituency: "Ramagundam" },
  "36024": { name: "Duddilla Sridhar Babu", party: "INC", constituency: "Manthani" },
  "36025": { name: "Chinthakunta Vijaya Ramana Rao", party: "INC", constituency: "Peddapalle" },
  "36026": { name: "Gangula Kamalakar", party: "BRS", constituency: "Karimnagar" },
  "36027": { name: "Medipally Sathyam", party: "INC", constituency: "Choppadandi" },
  "36028": { name: "Aadi Srinivas", party: "INC", constituency: "Vemulawada" },
  "36029": { name: "K. T. Rama Rao", party: "BRS", constituency: "Sircilla" },
  "36030": { name: "Kavvampally Satyanarayana", party: "INC", constituency: "Manakondur" },
  "36031": { name: "Padi Kaushik Reddy", party: "BRS", constituency: "Huzurabad" },
  "36032": { name: "Ponnam Prabhakar", party: "INC", constituency: "Husnabad" },
  "36033": { name: "T. Harish Rao", party: "BRS", constituency: "Siddipet" },
  "36034": { name: "Mynampally Rohith", party: "INC", constituency: "Medak" },
  "36035": { name: "Patlolla Sanjeeva Reddy", party: "INC", constituency: "Narayankhed" },
  "36036": { name: "C. Damodar Rajanarsimha", party: "INC", constituency: "Andole" },
  "36037": { name: "Vakiti Sunitha Laxma Reddy", party: "BRS", constituency: "Narsapur" },
  "36038": { name: "Koninty Manik Rao", party: "BRS", constituency: "Zahirabad" },
  "36039": { name: "Chinta Prabhakar", party: "BRS", constituency: "Sangareddy" },
  "36040": { name: "Gudem Mahipal Reddy", party: "INC", constituency: "Patancheru" },
  "36041": { name: "Kotha Prabhakar Reddy", party: "BRS", constituency: "Dubbak" },
  "36042": { name: "K. Chandrashekar Rao", party: "BRS", constituency: "Gajwel" },
  "36043": { name: "Chamakura Malla Reddy", party: "BRS", constituency: "Medchal" },
  "36044": { name: "Marri Rajashekhar Reddy", party: "BRS", constituency: "Malkajgiri" },
  "36045": { name: "K. P. Vivekanand", party: "BRS", constituency: "Quthbullapur" },
  "36046": { name: "Madhavaram Krishna Rao", party: "BRS", constituency: "Kukatpalle" },
  "36047": { name: "Bandari Lakshma Reddy", party: "BRS", constituency: "Uppal" },
  "36048": { name: "Malreddy Ranga Reddy", party: "INC", constituency: "Ibrahimpatnam" },
  "36049": { name: "Devireddy Sudhir Reddy", party: "BRS", constituency: "Lal Bahadur Nagar" },
  "36050": { name: "Patlolla Sabitha Indra Reddy", party: "BRS", constituency: "Maheshwaram" },
  "36051": { name: "T. Prakash Goud", party: "INC", constituency: "Rajendranagar" },
  "36052": { name: "Arekapudi Gandhi", party: "INC", constituency: "Serilingampally" },
  "36053": { name: "Kale Yadaiah", party: "INC", constituency: "Chevella" },
  "36054": { name: "Tammannagari Ram Mohan Reddy", party: "INC", constituency: "Pargi" },
  "36055": { name: "Gaddam Prasad Kumar", party: "INC", constituency: "Vikarabad" },
  "36056": { name: "B. Manohar Reddy", party: "INC", constituency: "Tandur" },
  "36057": { name: "Muta Gopal", party: "BRS", constituency: "Musheerabad" },
  "36058": { name: "Ahmed Balala", party: "AIMIM", constituency: "Malakpet" },
  "36059": { name: "Kaleru Venkatesham", party: "BRS", constituency: "Amberpet" },
  "36060": { name: "Vacant", party: "VACANT", constituency: "Khairatabad" },
  "36061": { name: "Naveen Yadav Vallala", party: "INC", constituency: "Jubilee Hills" },
  "36062": { name: "Talasani Srinivas Yadav", party: "BRS", constituency: "Sanathnagar" },
  "36063": { name: "Mohammed Majid Hussain", party: "AIMIM", constituency: "Nampally" },
  "36064": { name: "Kausar Mohiuddin", party: "AIMIM", constituency: "Karwan" },
  "36065": { name: "T. Raja Singh", party: "IND", constituency: "Goshamahal" },
  "36066": { name: "Mir Zulfeqar Ali", party: "AIMIM", constituency: "Charminar" },
  "36067": { name: "Akbaruddin Owaisi", party: "AIMIM", constituency: "Chandrayangutta" },
  "36068": { name: "Jaffar Hussain", party: "AIMIM", constituency: "Yakutpura" },
  "36069": { name: "Mohammed Mubeen", party: "AIMIM", constituency: "Bahadurpura" },
  "36070": { name: "T. Padma Rao Goud", party: "BRS", constituency: "Secunderabad" },
  "36071": { name: "Sri Ganesh", party: "INC", constituency: "Secunderabad Cantt." },
  "36072": { name: "Anumula Revanth Reddy", party: "INC", constituency: "Kodangal" },
  "36073": { name: "Chittem Parnika Reddy", party: "INC", constituency: "Narayanpet" },
  "36074": { name: "Yennam Srinivasa Reddy", party: "INC", constituency: "Mahbubnagar" },
  "36075": { name: "Anirudh Reddy Janampalli", party: "INC", constituency: "Jadcherla" },
  "36076": { name: "Gavinolla Madhusudan Reddy", party: "INC", constituency: "Devarkadra" },
  "36077": { name: "Vakiti Srihari", party: "INC", constituency: "Makthal" },
  "36078": { name: "Megha Reddy Tudi", party: "INC", constituency: "Wanaparthy" },
  "36079": { name: "Bandla Krishna Mohan Reddy", party: "INC", constituency: "Gadwal" },
  "36080": { name: "Vijayudu", party: "BRS", constituency: "Alampur" },
  "36081": { name: "Dr. Kuchkulla Rajesh Reddy", party: "INC", constituency: "Nagarkurnool" },
  "36082": { name: "Chikkudu Vamshi Krishna", party: "INC", constituency: "Achampet" },
  "36083": { name: "Narayan Reddy Kasireddy", party: "INC", constituency: "Kalwakurthy" },
  "36084": { name: "K. Shankaraiah", party: "INC", constituency: "Shadnagar" },
  "36085": { name: "Jupally Krishna Rao", party: "INC", constituency: "Kollapur" },
  "36086": { name: "Balu Naik Nenavath", party: "INC", constituency: "Devarakonda" },
  "36087": { name: "Kunduru Jayaveer", party: "INC", constituency: "Nagarjuna Sagar" },
  "36088": { name: "Bathula Laxma Reddy", party: "INC", constituency: "Miryalaguda" },
  "36089": { name: "Uttam Kumar Reddy Nalamada", party: "INC", constituency: "Huzurnagar" },
  "36090": { name: "Nalamada Padmavathi Reddy", party: "INC", constituency: "Kodad" },
  "36091": { name: "Guntakandla Jagadish Reddy", party: "BRS", constituency: "Suryapet" },
  "36092": { name: "Komati Reddy Venkat Reddy", party: "INC", constituency: "Nalgonda" },
  "36093": { name: "Komatireddy Raj Gopal Reddy", party: "INC", constituency: "Munugode" },
  "36094": { name: "Kumbam Anil Kumar Reddy", party: "INC", constituency: "Bhongir" },
  "36095": { name: "Vemula Veeresham", party: "INC", constituency: "Nakrekal" },
  "36096": { name: "Mandula Samel", party: "INC", constituency: "Thungathurthi" },
  "36097": { name: "Ilaiah Beerla", party: "INC", constituency: "Alair" },
  "36098": { name: "Palla Rajeshwar Reddy", party: "BRS", constituency: "Jangaon" },
  "36099": { name: "Kadiyam Srihari", party: "INC", constituency: "Ghanpur (Station)" },
  "36100": { name: "Yashaswini Mamidala", party: "INC", constituency: "Palakurthi" },
  "36101": { name: "Jatoth Ram Chander Naik", party: "INC", constituency: "Dornakal" },
  "36102": { name: "Dr. Murali Naik Bhukya", party: "INC", constituency: "Mahabubabad" },
  "36103": { name: "Donthi Madhava Reddy", party: "INC", constituency: "Narsampet" },
  "36104": { name: "Revuri Prakash Reddy", party: "INC", constituency: "Parkal" },
  "36105": { name: "Naini Rajender Reddy", party: "INC", constituency: "Warangal West" },
  "36106": { name: "Konda Surekha", party: "INC", constituency: "Warangal East" },
  "36107": { name: "K. R. Nagaraju", party: "INC", constituency: "Wardhannapet" },
  "36108": { name: "Gandra Satyanarayana Rao", party: "INC", constituency: "Bhupalpalle" },
  "36109": { name: "Danasari Anasuya Seethakka", party: "INC", constituency: "Mulug" },
  "36110": { name: "Payam Venkateswarlu", party: "INC", constituency: "Pinapaka" },
  "36111": { name: "Koram Kanakaiah", party: "INC", constituency: "Yellandu" },
  "36112": { name: "Tummala Nageswara Rao", party: "INC", constituency: "Khammam" },
  "36113": { name: "Ponguleti Srinivasa Reddy", party: "INC", constituency: "Palair" },
  "36114": { name: "Bhatti Vikramarka Mallu", party: "INC", constituency: "Madhira" },
  "36115": { name: "Ramdas Maloth", party: "INC", constituency: "Wyra" },
  "36116": { name: "Matta Ragamayee", party: "INC", constituency: "Sathupalli" },
  "36117": { name: "Kunamneni Sambasiva Rao", party: "CPI", constituency: "Kothagudem" },
  "36118": { name: "Adinarayana Jare", party: "INC", constituency: "Aswaraopeta" },
  "36119": { name: "Dr. Tellam Venkata Rao", party: "INC", constituency: "Bhadrachalam" },
};

export function lookupMlaByConstituency(acId: string): MlaInfo | null {
  const mla = MLA_DATABASE[acId];
  if (!mla) {
    return null;
  }

  return {
    ...mla,
    acId,
  };
}

export function getMlaFromLocation(
  location: LocationValidationResult
): MlaInfo | null {
  if (!location.isValid || !location.constituency) {
    return null;
  }

  return lookupMlaByConstituency(location.constituency.acId);
}

export function hasMlaData(acId: string): boolean {
  return acId in MLA_DATABASE;
}

export function getMlaDatabaseStats() {
  const totalConstituencies = 119;
  const populatedConstituencies = Object.keys(MLA_DATABASE).length;
  const coverage = (populatedConstituencies / totalConstituencies) * 100;

  return {
    totalConstituencies,
    populatedConstituencies,
    missingConstituencies: totalConstituencies - populatedConstituencies,
    coveragePercent: coverage.toFixed(1),
  };
}
