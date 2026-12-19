// The same license steps as they hold in every state (Dec 19, Dilan: build for everyone). The roads were researched
// for Texas; a student elsewhere reads these instead. Each line is what the field's national body says is common to
// all states, with that body's page (most list every state's board), read Dec 19 2026. "your state" becomes the
// student's state when Remy knows it. Nothing here states one state's own numbers.
// shortcut: nationwide wording, not each state's hours and fees; upgrade when a state's own rules are researched.
const NASBA = "https://nasba.org/licensure/", NCEES = "https://ncees.org/licensure/", APRN = "https://www.ncsbn.org/nursing-regulation/practice/aprn.page";
const ARRT = "https://www.arrt.org/pages/about-the-profession/state-licensing", NBCC = "https://www.nbcc.org/search/stateboarddirectory";
const ETS = "https://praxis.ets.org/state-requirements.html", ASWB = "https://www.aswb.org/licenses/how-to-get-a-license/";
const NAIC = "https://content.naic.org/state-insurance-departments", FSBPT = "https://www.fsbpt.org/Free-Resources/Licensing-Authorities-Contact-Information";
const AARC = "https://www.aarc.org/membership/state-societies/state-society-advocacy-resources/list-of-respiratory-therapist-state-licensure-contacts/";

/** [how the Texas step starts, the step in every state, source] */
export const NATIONWIDE: [string, string, string][] = [
  ["Plan your credit hours with your advisor: Texas now licenses CPAs", "Plan your credit hours with your advisor: your state's board sets the hours and experience for the CPA license, and many states are changing them", NASBA],
  ["You can sit for the CPA Exam once", "Check when your state lets you sit for the CPA Exam; it can be before you finish every hour the license needs", "https://nasba.org/exams/cpaexam/"],
  ["If you're going into insurance sales, you can take the Texas agent exam", "If you're going into insurance sales, your state's insurance department runs the agent license exam; ask whether you can take it before you graduate", NAIC],
  ["PE license after 4 years of engineering work, if your job needs one", "PE license after about 4 years of engineering work in most states, if your job needs one", NCEES],
  ["A Texas EIT certificate isn't required", "After the FE, your state's board can name you an engineer in training (EIT or EI); the PE itself needs about 4 years of engineering work in most states", NCEES],
  ["PE license after at least 4 years of engineering work", "PE license after about 4 years of engineering work in most states, plus the PE exam, if your work needs one", NCEES],
  ["Texas lets you start the ARE exams", "NCARB's tool shows when your state's board lets you start the ARE exams", "https://www.ncarb.org/get-licensed/licensing-requirements-tool"],
  ["Pass the NCE, then apply for your Texas APRN license", "Pass the NCE, then apply for your state's APRN license", APRN],
  ["Pass your national certification exam, then apply for the Texas APRN license", "Pass your national certification exam, then apply for your state's APRN license", APRN],
  ["Pass the ARRT exam (radiography) or an ARDMS exam (sonography)", "Pass the ARRT exam (radiography) or an ARDMS exam (sonography); more than 75% of states license radiographers, so check your state's rules", ARRT],
  ["PA school, most about 27 months", "PA school, most about 27 months for a master's, then the PANCE and your state's license", "https://www.nccpa.net/become-certified/"],
  ["PharmD, then the NAPLEX", "PharmD, then the NAPLEX and your state's pharmacy law exam (the MPJE in most states)", "https://nabp.pharmacy/programs/examinations/mpje/"],
  ["Dental school (DDS or DMD)", "Dental school (DDS or DMD), then the INBDE, a clinical exam and your state's license", "https://www.ada.org/resources/licensure"],
  ["Vet school (DVM)", "Vet school (DVM), then the NAVLE and your state's license", "https://www.icva.net/navle/"],
  ["Optometry school (OD)", "Optometry school (OD), NBEO boards, then your state's license", "https://www.arbo.org/"],
  ["DPT (usually three years)", "DPT (usually three years), then the NPTE and your state's license", FSBPT],
  ["OT program with fieldwork", "OT program with fieldwork, then the NBCOT exam and your state's license", "https://www.nbcot.org/state-boards"],
  ["Clinical rotations, then the BOC exam", "Clinical rotations, then the BOC exam and, in nearly every state, a state license or registration", "https://bocatc.org/athletic-trainers/state-regulation"],
  ["36-week internship (clinical fellowship)", "Clinical fellowship (about 36 weeks) under your state's rules, then the full license and, if you want it, the ASHA CCC", "https://www.asha.org/advocacy/state/"],
  ["Medical school, USMLE or COMLEX", "Medical school, USMLE or COMLEX, residency (your state sets how much comes before a full license), then your state's license", "https://www.fsmb.org/step-3/state-licensure/"],
  ["Apply to counseling master's programs", "Apply to counseling master's programs; school counselors get a separate certification from your state's education agency", "https://www.schoolcounselor.org/About-School-Counseling/State-Requirements-Programs/State-Certification-Requirements"],
  ["Master's, NCE, jurisprudence exam", "Master's, a national exam (NCE or NCMHCE), then supervised hours toward your state's full counselor license", NBCC],
  ["Apply for the Texas RCP certificate", "Apply for your state's respiratory care license with your program transcript and NBRC credential (49 states have one; Alaska doesn't)", AARC],
  ["Student teaching, and the TExES exams", "Student teaching, and your state's teacher exams for your subject (Praxis in many states)", ETS],
  ["Texas teaching certificate from TEA", "Teaching certificate or license from your state's education agency", ETS],
  ["BSW field placement", "BSW field placement; your state's board approves you for the ASWB Bachelor's exam, in some states before you graduate", "https://www.aswb.org/exam/"],
  ["LBSW (bachelor's) or LMSW (master's)", "A bachelor's or master's license through the ASWB exam (your state names its licenses); a clinical license needs supervised hours", ASWB],
  ["You can start at 18: Texas sales agents", "Take your state's pre-license courses (the hours vary), then the state exam", "https://www.arello.org/resources/regulatory-agencies/"],
  ["The TABC seller-server course", "An alcohol server course, if your job will involve alcohol; the state or city you work in says whether it's required", ""],
  ["Register as an apprentice with TDLR", "Register as an apprentice the way your state asks before you start", "https://www.apprenticeship.gov/career-seekers"],
  ["Journeyman license after about 8,000 supervised hours", "Journeyman license after your apprenticeship (often 4 to 5 years of supervised work; each state or city sets the hours); master electrician later", "https://www.bls.gov/ooh/construction-and-extraction/electricians.htm"],
];

/** Where a student finds their own state's board, by road (a road's sub-roads use their parent's). */
export const BOARDS: Record<string, string> = {
  accounting: NASBA, insurance: NAIC, "financial-planning": NAIC, engineering: NCEES, architecture: "https://www.ncarb.org/get-licensed/licensing-requirements-tool",
  nursing: "https://www.ncsbn.org/contact-bon.htm", crna: "https://www.ncsbn.org/contact-bon.htm", "nurse-practitioner": "https://www.ncsbn.org/contact-bon.htm",
  radiologic: ARRT, "pre-pa": "https://www.nccpa.net/become-certified/", "pre-pharmacy": "https://nabp.pharmacy/programs/examinations/mpje/", "pre-dental": "https://www.ada.org/resources/licensure",
  "pre-vet": "https://www.icva.net/navle/", "pre-optometry": "https://www.arbo.org/", "pre-pt": FSBPT, "pre-ot": "https://www.nbcot.org/state-boards",
  "athletic-training": "https://bocatc.org/athletic-trainers/state-regulation", slp: "https://www.asha.org/advocacy/state/", "pre-med": "https://www.fsmb.org/step-3/state-licensure/",
  counseling: NBCC, respiratory: AARC, teaching: ETS, "social-work": ASWB, "real-estate": "https://www.arello.org/resources/regulatory-agencies/", law: "https://www.ncbex.org/jurisdictions",
};
