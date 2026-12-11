// Owners (Dec 11, competitor gap 3): early programs (insight days, sophomore programs, fellowships, federal
// internships) for every field. Built by research on Dec 11, 2026 from each program's own page where it opened
// (/mnt/project-files/gaps-dec11/research/programs.json and programs-notes.md). Months are when applications usually
// open and close; only `sure` entries were confirmed for the 2026-27 cycle, the rest show "check the site".
// Ended programs (SHPEP, Doris Duke Conservation Scholars) and Chips Quinn (now early-career only) are left out.
export type Program = { name: string; org: string; field: string; years: number[]; who?: string; usOnly?: boolean; opens?: number; closes?: number; dates?: string; paid?: boolean; url: string; sure?: boolean };

export const PROGRAMS: Program[] = [
{
"name": "Possibilities Summits / Series",
"org": "Goldman Sachs",
"field": "Finance",
"years": [
1
],
"who": "open to all first-years; identity summits (Black, Hispanic/Latinx, Women, Pride, Veterans, HBCU, CUNY, Diverse Abilities)",
"dates": "year-long virtual program",
"url": "https://www.goldmansachs.com/careers/students/programs/americas/possibilities-summits.html"
},
{
"name": "Emerging Leaders Series",
"org": "Goldman Sachs",
"field": "Finance",
"years": [
2
],
"closes": 10,
"dates": "fall 2026 to spring 2027, virtual",
"url": "https://www.goldmansachs.com/careers/students/programs-and-internships/americas/emerging-leaders-series"
},
{
"name": "Early Insights Program",
"org": "Morgan Stanley",
"field": "Finance",
"years": [
1,
2
],
"opens": 10,
"closes": 10,
"dates": "virtual sessions early November",
"url": "https://www.morganstanley.com/careers"
},
{
"name": "JPMorganChase Fellowship Program",
"org": "JPMorganChase",
"field": "Finance",
"years": [
2
],
"who": "encourages Black, Hispanic and Latino students (not exclusive)",
"opens": 11,
"closes": 1,
"dates": "5 weeks, summer, paid",
"paid": true,
"url": "https://www.jpmorganchase.com/careers/explore-opportunities/programs/jpmcfellowship"
},
{
"name": "Early ID Program (Banking / Markets)",
"org": "Citi",
"field": "Finance",
"years": [
2
],
"opens": 10,
"closes": 11,
"dates": "three weeks, virtual; second cycle opens February",
"url": "https://jobs.citi.com"
},
{
"name": "Freshman Discovery",
"org": "Citi",
"field": "Finance",
"years": [
1
],
"opens": 3,
"dates": "three days in May, virtual",
"url": "https://jobs.citi.com"
},
{
"name": "Campus Insight Forum",
"org": "Bank of America",
"field": "Finance",
"years": [
2
],
"opens": 10,
"closes": 11,
"dates": "one event",
"url": "https://careers.bankofamerica.com/students"
},
{
"name": "Sophomore Discovery Fellowship",
"org": "Wells Fargo",
"field": "Finance",
"years": [
2
],
"opens": 8,
"dates": "virtual",
"url": "https://talent.wellsfargojobs.com"
},
{
"name": "Discover Citadel",
"org": "Citadel",
"field": "Finance",
"years": [
1,
2
],
"closes": 3,
"dates": "NYC, early April",
"url": "https://www.citadel.com/careers"
},
{
"name": "Girls Who Invest Scholars Program",
"org": "Girls Who Invest",
"field": "Finance",
"years": [
1,
2
],
"who": "women",
"opens": 7,
"closes": 10,
"dates": "April intensives (virtual/in person)",
"url": "https://www.girlswhoinvest.org"
},
{
"name": "Financial Restructuring Insight Day",
"org": "Houlihan Lokey",
"field": "Finance",
"years": [
2
],
"opens": 11,
"closes": 11,
"dates": "one day",
"url": "https://hl.com/careers"
},
{
"name": "Investment Banking / Global Markets Insight Day",
"org": "Jefferies",
"field": "Finance",
"years": [
2
],
"opens": 11,
"closes": 11,
"dates": "one day",
"url": "https://www.jefferies.com/careers"
},
{
"name": "Sophomore Job Shadow Program",
"org": "Lincoln International",
"field": "Finance",
"years": [
2
],
"opens": 10,
"closes": 12,
"dates": "Chicago, January",
"url": "https://lincolninternational.com/careers"
},
{
"name": "Invest in Success Program",
"org": "TD Securities",
"field": "Finance",
"years": [
2
],
"opens": 10,
"closes": 11,
"dates": "New York",
"url": "https://www.tdsecurities.com/careers"
},
{
"name": "Sophomore Insight Program (New York)",
"org": "Standard Chartered",
"field": "Finance",
"years": [
2
],
"opens": 10,
"closes": 11,
"dates": "NYC, February",
"url": "https://connections.villanova.edu/resources/sophomore-programs/"
},
{
"name": "North Star Program",
"org": "Vanguard",
"field": "Finance",
"years": [
2
],
"opens": 3,
"closes": 3,
"url": "https://www.vanguardjobs.com/students/"
},
{
"name": "Open Sophomore Opportunity Summit",
"org": "BNP Paribas",
"field": "Finance",
"years": [
2
],
"opens": 10,
"url": "https://usa.bnpparibas/en/homepage/join-us/our-opportunities/students-graduates/"
},
{
"name": "Leadership Development Program",
"org": "Moelis & Company",
"field": "Finance",
"years": [
2
],
"closes": 10,
"dates": "NYC early January",
"url": "https://www.moelis.com/careers"
},
{
"name": "IB Sophomore Series",
"org": "KeyBanc Capital Markets",
"field": "Finance",
"years": [
2
],
"closes": 11,
"dates": "mid-Dec to early Feb sessions",
"url": "https://www.key.com/careers"
},
{
"name": "D. E. Shaw Fellowships (Discovery, Latitude, Momentum, Nexus)",
"org": "D. E. Shaw",
"field": "Finance",
"years": [
2
],
"opens": 11,
"dates": "three days, NYC, January",
"url": "https://fellowships.deshaw.com"
},
{
"name": "First-Year Trading & Technology Program (FTTP)",
"org": "Jane Street",
"field": "Finance",
"years": [
1
],
"closes": 1,
"dates": "a few days",
"url": "https://www.janestreet.com/join-jane-street/programs-and-events/fttp/"
},
{
"name": "INSIGHT",
"org": "Jane Street",
"field": "Finance",
"years": [
1,
2,
3,
4
],
"who": "women, transgender and gender-expansive students",
"closes": 10,
"dates": "Jan 4-9, 2027, NYC",
"url": "https://www.janestreet.com"
},
{
"name": "Women in Trading & Technology Internship",
"org": "Hudson River Trading",
"field": "Finance",
"years": [
2
],
"who": "underrepresented backgrounds in tech and finance",
"opens": 1,
"dates": "2-4 weeks",
"url": "https://www.hudsonrivertrading.com/student-opportunities/"
},
{
"name": "Spring Insight",
"org": "HSBC",
"field": "Finance",
"years": [
1,
2
],
"dates": "two days in March",
"url": "https://www.hsbc.com/careers"
},
{
"name": "College Fast Track to Finance",
"org": "Forte Foundation",
"field": "Finance",
"years": [
1,
2,
3
],
"who": "women",
"closes": 9,
"dates": "one-day conference (fall Atlanta Oct 2, 2026; spring NYC Feb 2026)",
"url": "https://www.fortefoundation.org"
},
{
"name": "Discovery Intern (Audit/Tax)",
"org": "Deloitte",
"field": "Accounting",
"years": [
2,
3
],
"opens": 7,
"closes": 2,
"dates": "8-10 weeks, June-August",
"paid": true,
"url": "https://www2.deloitte.com/us/en/pages/careers/articles/join-deloitte-students.html"
},
{
"name": "Compass Conference",
"org": "Deloitte",
"field": "Accounting",
"years": [
1
],
"opens": 3,
"closes": 5,
"url": "https://connections.villanova.edu/resources/sophomore-programs/"
},
{
"name": "Embark",
"org": "KPMG",
"field": "Accounting",
"years": [
1,
2,
3
],
"opens": 9,
"closes": 1,
"url": "https://www.kpmguscareers.com"
},
{
"name": "Destination CPA + 2027 internship",
"org": "PwC",
"field": "Accounting",
"years": [
2
],
"opens": 8,
"closes": 11,
"url": "https://www.pwc.com/us/en/careers/university-relations.html"
},
{
"name": "Pathway to Success",
"org": "BDO",
"field": "Accounting",
"years": [
1,
2
],
"opens": 8,
"url": "https://www.bdo.com/careers"
},
{
"name": "Career Academy",
"org": "CBIZ",
"field": "Accounting",
"years": [
2,
3
],
"opens": 6,
"dates": "winter event",
"url": "https://www.cbiz.com/careers"
},
{
"name": "National Case Competition",
"org": "Crowe",
"field": "Accounting",
"years": [
1,
2
],
"closes": 10,
"url": "https://www.crowe.com/careers"
},
{
"name": "Sophomore Summer Business Analyst",
"org": "McKinsey & Company",
"field": "Consulting",
"years": [
2
],
"opens": 5,
"closes": 6,
"dates": "summer",
"paid": true,
"url": "https://www.mckinsey.com/careers"
},
{
"name": "Building Entrepreneurial Leaders (BEL)",
"org": "Bain & Company",
"field": "Consulting",
"years": [
2
],
"url": "https://www.bain.com/careers"
},
{
"name": "CREW (Connecting & Resourcing Empowered Women)",
"org": "Bain & Company",
"field": "Consulting",
"years": [
2
],
"who": "women",
"opens": 11,
"closes": 12,
"url": "https://www.bain.com/careers"
},
{
"name": "First Forward",
"org": "Bain & Company",
"field": "Consulting",
"years": [
2
],
"who": "first-gen or low-income",
"closes": 4,
"dates": "in person, late May",
"url": "https://www.bain.com/careers"
},
{
"name": "Consulting Kickstart",
"org": "Bain & Company",
"field": "Consulting",
"years": [
2
],
"closes": 10,
"dates": "three October webinars",
"url": "https://www.bain.com/careers"
},
{
"name": "BCG Launch",
"org": "Boston Consulting Group",
"field": "Consulting",
"years": [
1,
2,
3,
4
],
"opens": 2,
"closes": 4,
"dates": "virtual sessions",
"url": "https://careers.bcg.com"
},
{
"name": "IMPACT Summer Leadership Program",
"org": "FTI Consulting",
"field": "Consulting",
"years": [
2
],
"opens": 1,
"closes": 2,
"dates": "summer",
"paid": true,
"url": "https://www.fticonsulting.com/careers"
},
{
"name": "Discover Protiviti",
"org": "Protiviti",
"field": "Consulting",
"years": [
2
],
"opens": 11,
"closes": 3,
"url": "https://www.protiviti.com/us-en/careers"
},
{
"name": "Emerging Leaders Program",
"org": "EY-Parthenon",
"field": "Consulting",
"years": [
2
],
"url": "https://www.ey.com/en_us/careers"
},
{
"name": "Student Empowerment Program",
"org": "Accenture",
"field": "Consulting",
"years": [
1,
2
],
"who": "women and ethnically diverse students",
"dates": "multi-year",
"url": "https://www.accenture.com/us-en/careers"
},
{
"name": "STEP Internship",
"org": "Google",
"field": "Tech",
"years": [
1,
2
],
"who": "especially for underrepresented groups",
"closes": 10,
"dates": "12 weeks, May-Aug or Jun-Sep",
"paid": true,
"url": "https://www.google.com/about/careers/applications/buildyourfuture/"
},
{
"name": "Explore Microsoft",
"org": "Microsoft",
"field": "Tech",
"years": [
1,
2
],
"closes": 10,
"dates": "12 weeks, summer",
"paid": true,
"url": "https://careers.microsoft.com/v2/global/en/exploremicrosoft"
},
{
"name": "Meta University",
"org": "Meta",
"field": "Tech",
"years": [
1,
2
],
"who": "historically underrepresented in CS",
"opens": 9,
"closes": 12,
"dates": "8 weeks, Jun-Aug",
"paid": true,
"url": "https://www.metacareers.com"
},
{
"name": "Amazon Future Engineer internship",
"org": "Amazon",
"field": "Tech",
"years": [
1,
2
],
"opens": 11,
"dates": "summer",
"paid": true,
"url": "https://www.amazonfutureengineer.com"
},
{
"name": "Early Internship Program / Tech Summit",
"org": "Capital One",
"field": "Tech",
"years": [
2
],
"opens": 8,
"dates": "10 weeks, summer",
"paid": true,
"url": "https://www.capitalonecareers.com/internship-programs"
},
{
"name": "Ignite",
"org": "NVIDIA",
"field": "Tech",
"years": [
1,
2
],
"who": "historically underrepresented communities",
"dates": "12-week pre-internship",
"paid": true,
"url": "https://www.nvidia.com/en-us/about-nvidia/careers/university-recruiting/"
},
{
"name": "UberSTAR / Career Prep",
"org": "Uber",
"field": "Tech",
"years": [
1,
2
],
"opens": 8,
"dates": "summer",
"url": "https://jobs.uber.com/en/teams/emerging-talent/"
},
{
"name": "Thrive Program",
"org": "Duolingo",
"field": "Tech",
"years": [
2
],
"who": "underrepresented in tech",
"dates": "8 weeks, summer",
"paid": true,
"url": "https://blog.duolingo.com/duolingo-thrive-intern-program/"
},
{
"name": "First Play",
"org": "LinkedIn",
"field": "Tech",
"years": [
1,
2
],
"paid": true,
"url": "https://careers.linkedin.com/pathways-programs/internships/Technical/first-play"
},
{
"name": "SEO Tech Developer",
"org": "SEO",
"field": "Tech",
"years": [
1,
2
],
"who": "underrepresented students",
"dates": "virtual program + 6-week paid summer residency",
"paid": true,
"url": "https://tech.seo-usa.org/"
},
{
"name": "Futureforce Tech Launchpad",
"org": "Salesforce / CodePath",
"field": "Tech",
"years": [
2
],
"dates": "pre-internship, San Francisco",
"url": "https://info.codepath.org/futureforce-tech-launchpad"
},
{
"name": "Career Academy for Tech",
"org": "PayPal",
"field": "Tech",
"years": [
2
],
"who": "first-generation",
"url": "https://careers.pypl.com/university-hiring/university-overview/"
},
{
"name": "Code2040 Fellows Program",
"org": "Code2040",
"field": "Tech",
"years": [
1,
2,
3,
4
],
"who": "Black and/or Latinx",
"opens": 4,
"closes": 6,
"dates": "10-month fellowship Sep-Jul incl. summer internship",
"url": "https://programs.code2040.org/pages/fellows"
},
{
"name": "ColorStack",
"org": "ColorStack",
"field": "Tech",
"years": [
1,
2,
3,
4
],
"who": "Black and Latinx CS students",
"dates": "year-round community",
"url": "https://www.colorstack.org/students"
},
{
"name": "Rewriting the Code Fellowship",
"org": "Rewriting the Code",
"field": "Tech",
"years": [
1,
2,
3,
4
],
"who": "women in tech majors",
"opens": 4,
"dates": "year-long",
"url": "https://rewritingthecode.org"
},
{
"name": "Outreachy internships",
"org": "Outreachy",
"field": "Tech",
"years": [
1,
2,
3,
4
],
"who": "groups underrepresented in tech",
"closes": 2,
"dates": "remote, ~3 months (summer and winter rounds)",
"paid": true,
"url": "https://www.outreachy.org/docs/applicant/"
},
{
"name": "Google Summer of Code",
"org": "Google",
"field": "Tech",
"years": [
1,
2,
3,
4
],
"opens": 3,
"dates": "~10 weeks, summer, remote",
"url": "https://summerofcode.withgoogle.com/how-it-works"
},
{
"name": "Danaher Jump",
"org": "Danaher",
"field": "Tech",
"years": [
1,
2
],
"opens": 9,
"dates": "Jan-May 2027",
"url": "https://jobs.danaher.com"
},
{
"name": "Summer Internships (quant research, data science)",
"org": "Two Sigma",
"field": "Data",
"years": [
1,
2
],
"dates": "10 weeks, summer 2027",
"paid": true,
"url": "https://www.twosigma.com/careers"
},
{
"name": "Civic Digital Fellowship",
"org": "Coding it Forward",
"field": "Data",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"dates": "10 weeks in D.C., $4,000+ stipend",
"url": "https://codingitforward.com"
},
{
"name": "Datathons",
"org": "Citadel / Citadel Securities",
"field": "Data",
"years": [
1,
2,
3,
4
],
"dates": "one-day/weekend competitions",
"url": "https://prospectrockpartners.com/early-insight-programs-for-2027/"
},
{
"name": "Data Journalism Internship",
"org": "Dow Jones News Fund",
"field": "Data",
"years": [
2,
3,
4
],
"opens": 9,
"closes": 11,
"dates": "10+ weeks summer, $525+/week, pre-training",
"paid": true,
"url": "https://dowjonesnewsfund.org/?p=480",
"sure": true
},
{
"name": "Student Researcher",
"org": "Google",
"field": "Data",
"years": [
1,
2,
3,
4
],
"who": "technical majors",
"closes": 11,
"paid": true,
"url": "https://www.google.com/about/careers/applications/"
},
{
"name": "OSTEM Internships",
"org": "NASA",
"field": "Engineering",
"years": [
1,
2,
3,
4
],
"who": "STEM and non-STEM",
"usOnly": true,
"closes": 3,
"dates": "summer 10 weeks; fall/spring 15 weeks",
"url": "https://www.nasa.gov/learning-resources/internship-programs/",
"sure": true
},
{
"name": "Pathways Internship",
"org": "NASA",
"field": "Engineering",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"opens": 9,
"closes": 9,
"dates": "Spring 2027 starts Jan 25, 2027",
"paid": true,
"url": "https://www.nasa.gov/careers/pathways/",
"sure": true
},
{
"name": "Summer 2027 Internship Program",
"org": "Boeing",
"field": "Engineering",
"years": [
1,
2,
3,
4
],
"dates": "summer 2027, paid",
"paid": true,
"url": "https://jobs.boeing.com"
},
{
"name": "College Internships",
"org": "Lockheed Martin",
"field": "Engineering",
"years": [
1,
2,
3,
4
],
"paid": true,
"url": "https://lockheedmartin.com/en-us/careers/candidates/students-early-careers.html"
},
{
"name": "Engineering & Sciences Conference",
"org": "Out for Undergrad",
"field": "Engineering",
"years": [
1,
2,
3
],
"who": "LGBTQ+",
"dates": "fall conference",
"url": "https://www.outforundergrad.org/apply"
},
{
"name": "Commonwealth STEM Industry Internship Program",
"org": "Commonwealth of Virginia",
"field": "Engineering",
"years": [
2,
3,
4
],
"who": "30+ credits",
"dates": "paid summer",
"paid": true,
"url": "https://engineering.virginia.edu/offices-programs/center-engineering-career-development/blogs/internships-and-summer-experiences-1st-and-2nd-years"
},
{
"name": "U.S. Internship Opportunities",
"org": "ExxonMobil",
"field": "Energy",
"years": [
1,
2,
3,
4
],
"paid": true,
"url": "https://corporate.exxonmobil.com/careers/internship-opportunities"
},
{
"name": "Engineering Internship/Co-op Program - Summer 2027",
"org": "Duke Energy",
"field": "Energy",
"years": [
1,
2,
3,
4
],
"dates": "summer 2027",
"paid": true,
"url": "https://www.duke-energy.com/our-company/careers"
},
{
"name": "POWER Intern Program",
"org": "U.S. Department of Energy",
"field": "Energy",
"years": [
1,
2,
3,
4
],
"url": "https://science.gmu.edu/current-students/science-jobs/power-intern-program-us-department-energy"
},
{
"name": "Community College Internships (CCI)",
"org": "U.S. Department of Energy",
"field": "Energy",
"years": [
1,
2
],
"who": "community college students",
"opens": 10,
"closes": 1,
"dates": "Summer 2027 term (10 weeks); fall and spring terms also exist",
"url": "https://science.osti.gov/wdts/cci/how-to-apply",
"sure": true
},
{
"name": "White House Internship Program",
"org": "The White House",
"field": "Government & policy",
"years": [
2,
3,
4
],
"who": "2+ semesters of college",
"usOnly": true,
"opens": 12,
"closes": 1,
"dates": "Summer: Jun 2-Aug 6, 2027; Fall: Sep 1-Dec 17, 2027",
"url": "https://www.whitehouse.gov/internships/",
"sure": true
},
{
"name": "Student Internship Program (Pathways)",
"org": "U.S. Department of State",
"field": "Government & policy",
"years": [
3,
4
],
"who": "60+ credit hours, 3.2 GPA",
"usOnly": true,
"paid": true,
"url": "https://careers.state.gov/interns-fellows/student-internship-program/"
},
{
"name": "Harry S. Truman Scholarship",
"org": "Truman Foundation",
"field": "Government & policy",
"years": [
3
],
"who": "public-service career",
"usOnly": true,
"closes": 2,
"dates": "finalist interviews Mar 1-Apr 15, 2027",
"url": "https://www.truman.gov",
"sure": true
},
{
"name": "PPIA Junior Summer Institute",
"org": "PPIA",
"field": "Government & policy",
"years": [
3
],
"opens": 9,
"closes": 11,
"dates": "7 weeks, June-July",
"url": "https://www.ppiaprogram.org/JSI",
"sure": true
},
{
"name": "FBI Honors Internship",
"org": "FBI",
"field": "Government & policy",
"years": [
2,
3,
4
],
"who": "3.0 GPA, full-time",
"usOnly": true,
"opens": 2,
"closes": 3,
"dates": "Jun 1-Aug 6, 2027 (summer 2027 class)",
"paid": true,
"url": "https://fbijobs.gov"
},
{
"name": "Summer Internship",
"org": "National Security Agency",
"field": "Government & policy",
"years": [
1,
2,
3,
4
],
"who": "3.0 GPA",
"usOnly": true,
"opens": 8,
"dates": "12 weeks, mid-May to mid-Aug",
"paid": true,
"url": "https://www.intelligencecareers.gov/nsa"
},
{
"name": "Undergraduate Internship",
"org": "CIA",
"field": "Government & policy",
"years": [
1,
2,
3,
4
],
"who": "3.0 GPA preferred",
"usOnly": true,
"closes": 12,
"dates": "some span two summers",
"paid": true,
"url": "https://www.cia.gov/careers"
},
{
"name": "Congressional office internships",
"org": "U.S. House and Senate offices",
"field": "Government & policy",
"years": [
1,
2,
3,
4
],
"dates": "semester or summer",
"url": "https://www.house.gov/educators-and-students/congressional-internships"
},
{
"name": "Brookings Institution Internships",
"org": "Brookings",
"field": "Government & policy",
"years": [
1,
2,
3,
4
],
"opens": 11,
"closes": 1,
"dates": "three terms per year",
"paid": true,
"url": "https://www.brookings.edu/careers/"
},
{
"name": "Summer@Urban",
"org": "Urban Institute",
"field": "Government & policy",
"years": [
1,
2,
3,
4
],
"opens": 11,
"closes": 1,
"dates": "10 weeks",
"url": "https://www.urban.org/about/careers"
},
{
"name": "Plus, Guided Journey (PLUS)",
"org": "LSAC",
"field": "Law",
"years": [
3,
4
],
"who": "students facing structural barriers",
"usOnly": true,
"opens": 12,
"closes": 1,
"dates": "year-long, virtual",
"url": "https://www.lsac.org/discover-law/diversity-law-school/plus-program",
"sure": true
},
{
"name": "PLUS Summer programs (host law schools)",
"org": "LSAC / host law schools",
"field": "Law",
"years": [
1,
2,
3
],
"dates": "summer, at host law schools",
"url": "https://lsac.org/discover-law/diversity-law-school/plus-program/plus-summer"
},
{
"name": "SEO Law Fellowship",
"org": "SEO",
"field": "Law",
"years": [
4
],
"who": "underrepresented students",
"dates": "summer at law firms",
"paid": true,
"url": "https://www.seo-usa.org/law/our-program/apply-to-fellowship"
},
{
"name": "NIH Summer Internship Program (SIP)",
"org": "National Institutes of Health",
"field": "Healthcare",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"opens": 10,
"closes": 1,
"dates": "8+ weeks between May 10-Aug 31, 2027",
"url": "https://www.training.nih.gov"
},
{
"name": "CDC Internship Programs (Pathways)",
"org": "CDC",
"field": "Healthcare",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"paid": true,
"url": "https://www.cdc.gov/careers"
},
{
"name": "INROADS Healthcare Industry Internship",
"org": "INROADS",
"field": "Healthcare",
"years": [
1,
2,
3
],
"who": "African American students",
"dates": "multi-year paid internship",
"paid": true,
"url": "https://inroads.org/internships/eligibility/"
},
{
"name": "Finance Immersion Experience",
"org": "Johnson & Johnson",
"field": "Healthcare",
"years": [
2,
3
],
"opens": 3,
"closes": 5,
"url": "https://www.careers.jnj.com"
},
{
"name": "BSN Student Nurse Extern Program",
"org": "Michigan Medicine",
"field": "Nursing",
"years": [
3
],
"who": "traditional BSN, 3.0 GPA, 3 clinical rotations",
"opens": 11,
"closes": 11,
"dates": "May 17-Jul 30, 2027, ~11 weeks",
"paid": true,
"url": "https://www.uofmhealth.org/bsn-student-nurse-extern-program",
"sure": true
},
{
"name": "Nurse Summer Extern Program",
"org": "Atrium Health Wake Forest Baptist",
"field": "Nursing",
"years": [
3
],
"who": "rising senior BSN; NC Nurse Aide registry",
"opens": 9,
"closes": 11,
"dates": "Jun 1-Jul 31, 2027",
"paid": true,
"url": "https://www.wakehealth.edu/about-us/training-programs/students/nurse-summer-extern-program",
"sure": true
},
{
"name": "Summer Nurse Extern Program",
"org": "Children's Mercy Kansas City",
"field": "Nursing",
"years": [
3
],
"who": "graduating Dec 2027/May 2028, 1+ clinical rotation",
"dates": "320 hours May-Aug 2027",
"paid": true,
"url": "https://www.childrensmercy.org/professional-education/student-education/nursing-student-programs/summer-nurse-extern-program/"
},
{
"name": "Nursing Student Externship",
"org": "Johns Hopkins Medicine",
"field": "Nursing",
"years": [
3
],
"who": "rising seniors, passed Fundamentals",
"opens": 10,
"dates": "10 weeks from first week of June",
"paid": true,
"url": "https://hopkinsmedicine.org/nursing/jobs/nursing-students"
},
{
"name": "PSNE-2 Summer Program",
"org": "MD Anderson Cancer Center",
"field": "Nursing",
"years": [
3
],
"who": "BSN, 2+ clinical rotations",
"opens": 1,
"dates": "~11 weeks from mid-late May 2027",
"paid": true,
"url": "https://www.mdanderson.org/education-training/clinical-training/nursing-education/professional-student-nurse-extern.html",
"sure": true
},
{
"name": "Science Undergraduate Laboratory Internships (SULI)",
"org": "U.S. Department of Energy",
"field": "Science research",
"years": [
1,
2,
3,
4
],
"who": "3.0 GPA",
"usOnly": true,
"opens": 10,
"closes": 1,
"dates": "10 weeks, summer, at 17 national labs",
"url": "https://science.osti.gov/wdts/suli",
"sure": true
},
{
"name": "Amgen Scholars (U.S.)",
"org": "Amgen Foundation",
"field": "Science research",
"years": [
2,
3
],
"usOnly": true,
"closes": 2,
"dates": "summer, 8-10 weeks at host universities",
"url": "https://amgenscholars.com/"
},
{
"name": "Summer Undergraduate Research Fellowship (SURF)",
"org": "NIST",
"field": "Science research",
"years": [
1,
2,
3,
4
],
"who": "full-time undergrad; first-years encouraged",
"usOnly": true,
"closes": 1,
"dates": "Jun 2-Aug 13, 2027 (11 weeks)",
"paid": true,
"url": "https://www.nist.gov/surf",
"sure": true
},
{
"name": "Research Experiences for Undergraduates (REU) sites",
"org": "National Science Foundation",
"field": "Science research",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"closes": 3,
"dates": "summer, ~10 weeks",
"url": "https://www.nsf.gov/funding/initiatives/reu/students"
},
{
"name": "Gold Rising",
"org": "Academy of Motion Picture Arts and Sciences",
"field": "Arts & media",
"years": [
1,
2,
3,
4
],
"opens": 1,
"closes": 2,
"dates": "Jun 9-Aug 4, 2026",
"paid": true,
"url": "https://oscars.org/gold-rising",
"sure": true
},
{
"name": "Summer Internship Program",
"org": "NBCUniversal",
"field": "Arts & media",
"years": [
1,
2,
3,
4
],
"opens": 11,
"closes": 12,
"dates": "Jun 7-Aug 13, 2027",
"url": "https://www.nbcunicareers.com",
"sure": true
},
{
"name": "Getty Marrow Undergraduate Internships",
"org": "Getty Foundation",
"field": "Arts & media",
"years": [
3,
4
],
"who": "LA County residents/students (per search titles)",
"dates": "Jun 7 - Aug 13, 2027; $7,400",
"paid": true,
"url": "https://www.getty.edu/projects/getty-marrow-undergraduate-internships/"
},
{
"name": "Smithsonian Internships",
"org": "Smithsonian Institution",
"field": "Arts & media",
"years": [
1,
2,
3,
4
],
"closes": 3,
"dates": "summer",
"url": "https://www.smithsonianofi.com"
},
{
"name": "Emma Bowen Foundation Fellowship",
"org": "Emma Bowen Foundation",
"field": "Arts & media",
"years": [
1,
2
],
"who": "students of color (per search titles)",
"opens": 9,
"closes": 4,
"dates": "8-12 week paid internships from May/June",
"paid": true,
"url": "https://www.emmabowenfoundation.org"
},
{
"name": "Disney College Program",
"org": "Disney",
"field": "Sports & hospitality",
"years": [
1,
2,
3,
4
],
"opens": 8,
"dates": "4-8 months, on site",
"paid": true,
"url": "https://jobs.disneycareers.com"
},
{
"name": "Digital Media Internship",
"org": "Dow Jones News Fund",
"field": "Journalism",
"years": [
2,
3,
4
],
"opens": 9,
"closes": 11,
"dates": "10+ weeks from mid-May/June, $525+/week",
"paid": true,
"url": "https://dowjonesnewsfund.org",
"sure": true
},
{
"name": "Times Corps",
"org": "The New York Times",
"field": "Journalism",
"years": [
1,
2,
3
],
"who": "rising freshmen to juniors",
"dates": "multi-year mentorship",
"url": "https://www.nytco.com"
},
{
"name": "Business Internships",
"org": "The New York Times",
"field": "Journalism",
"years": [
1,
2,
3,
4
],
"opens": 10,
"closes": 11,
"dates": "~10 weeks from ~Jun 1, 2027",
"paid": true,
"url": "https://www.nytco.com/careers"
},
{
"name": "NPR Internships",
"org": "NPR",
"field": "Journalism",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"dates": "semester terms, $20/hr",
"paid": true,
"url": "https://www.npr.org/internships/"
},
{
"name": "Andscape Rhoden Fellowship",
"org": "ESPN Andscape / UNCF",
"field": "Journalism",
"years": [
2,
3,
4
],
"who": "HBCU students (per search)",
"url": "https://uncf.org/pages/espns-rhoden-fellowship"
},
{
"name": "Multicultural Advertising Intern Program (MAIP)",
"org": "4A's Foundation",
"field": "Marketing",
"years": [
3,
4
],
"who": "all backgrounds welcome",
"usOnly": true,
"opens": 10,
"closes": 12,
"dates": "18-week fellowship incl. 10-week paid internship Jun-Aug 2027",
"paid": true,
"url": "https://www.aaaa.org/4as-foundation/maip/"
},
{
"name": "Most Promising Multicultural Students",
"org": "American Advertising Federation",
"field": "Marketing",
"years": [
4
],
"who": "multicultural students",
"closes": 11,
"dates": "NYC, Feb 22-25, 2027",
"url": "https://www.aaf.org/Public/Events/Awards/Most_Promising_Multicultural_Students/Eligibility.aspx",
"sure": true
},
{
"name": "Sophomore Summit",
"org": "Abercrombie & Fitch",
"field": "Marketing",
"years": [
2
],
"url": "https://corporate.abercrombie.com/careers"
},
{
"name": "Business Conference",
"org": "Out for Undergrad",
"field": "Marketing",
"years": [
1,
2,
3
],
"who": "LGBTQ+",
"dates": "fall conference, NYC (Oct 8-10, 2026)",
"url": "https://www.outforundergrad.org"
},
{
"name": "Breakthrough Summer Teaching Fellowship",
"org": "Breakthrough Collaborative",
"field": "Education & nonprofit",
"years": [
1,
2,
3,
4
],
"closes": 2,
"dates": "Nine weeks, summer 2027; living stipend",
"url": "https://breakthroughcollaborative.org",
"sure": true
},
{
"name": "AmeriCorps VISTA",
"org": "AmeriCorps",
"field": "Education & nonprofit",
"years": [
4
],
"usOnly": true,
"dates": "full-time, one year",
"url": "https://www.extern.com/post/government-internships-summer-2027-guide"
},
{
"name": "Blackstone Real Estate Leaders (BREL)",
"org": "Blackstone",
"field": "Real estate",
"years": [
2
],
"closes": 10,
"dates": "January program",
"url": "https://www.blackstone.com/careers/students"
},
{
"name": "Commercial Real Estate Summer Program",
"org": "JPMorganChase",
"field": "Real estate",
"years": [
1,
2,
3,
4
],
"dates": "summer",
"paid": true,
"url": "https://www.jpmorganchase.com/careers/explore-opportunities/programs/cre-summer"
},
{
"name": "NBA HBCU Fellowship",
"org": "NBA",
"field": "Sports & hospitality",
"years": [
2,
3
],
"who": "HBCU students",
"opens": 11,
"closes": 11,
"dates": "Jun 7 - Aug 13, 2027",
"paid": true,
"url": "https://www.nba.com/news/nba-hbcu-fellowship-applications-open-2027",
"sure": true
},
{
"name": "Summer Internship Program",
"org": "Major League Baseball",
"field": "Sports & hospitality",
"years": [
1,
2,
3,
4
],
"closes": 12,
"dates": "summer",
"paid": true,
"url": "https://www.mlb.com/careers/programs"
},
{
"name": "HSG Business Fellowship",
"org": "Haslam Sports Group (Cleveland Browns)",
"field": "Sports & hospitality",
"years": [
4
],
"opens": 11,
"closes": 12,
"dates": "Jun 2027 - May 2028 (paid, full-time)",
"paid": true,
"url": "https://www.clevelandbrowns.com/news/haslam-sports-group-opens-applications-for-seventh-class-of-business-fellowship-program",
"sure": true
},
{
"name": "NFL Student Opportunities (HBCU initiatives)",
"org": "NFL",
"field": "Sports & hospitality",
"years": [
1,
2,
3,
4
],
"who": "HBCU students",
"url": "https://static.www.nfl.com/league/causes/hbcu/2025_NFL_StudentOpportunities.pdf"
},
{
"name": "Supply Network Operations Emerging Leaders (Sophomores)",
"org": "Procter & Gamble",
"field": "Supply chain & operations",
"years": [
2
],
"dates": "summer internship",
"paid": true,
"url": "https://pgcareers.com"
},
{
"name": "Supply Chain Internship Program - Summer 2027",
"org": "The Campbell's Company",
"field": "Supply chain & operations",
"years": [
2,
3
],
"dates": "summer 2027",
"paid": true,
"url": "https://careers.thecampbellscompany.com"
},
{
"name": "Global Supply Chain Operations Undergraduate Internship",
"org": "Nike",
"field": "Supply chain & operations",
"years": [
2,
3
],
"dates": "summer",
"paid": true,
"url": "https://careers.nike.com"
},
{
"name": "2027 Summer Intern - Manufacturing / Supply Chain",
"org": "General Motors",
"field": "Supply chain & operations",
"years": [
2,
3
],
"dates": "summer 2027",
"paid": true,
"url": "https://search-careers.gm.com"
},
{
"name": "Operations Manager Intern (Summer 2027)",
"org": "Target",
"field": "Supply chain & operations",
"years": [
3
],
"dates": "summer 2027",
"paid": true,
"url": "https://corporate.target.com/careers"
},
{
"name": "Ernest F. Hollings Undergraduate Scholarship",
"org": "NOAA",
"field": "Agriculture & environment",
"years": [
2
],
"who": "3.0 GPA; NOAA-relevant major",
"usOnly": true,
"opens": 9,
"closes": 1,
"dates": "paid 10-week summer internship + $9,500/yr for 2 years",
"paid": true,
"url": "https://www.noaa.gov/office-education/hollings-scholarship",
"sure": true
},
{
"name": "Udall Undergraduate Scholarship",
"org": "Udall Foundation",
"field": "Agriculture & environment",
"years": [
2,
3
],
"who": "environment, or Native American tribal policy/health care",
"usOnly": true,
"opens": 10,
"closes": 3,
"dates": "scholarship ($7,500) + orientation",
"url": "https://www.udall.gov"
},
{
"name": "USDA 1890 National Scholars Program",
"org": "USDA",
"field": "Agriculture & environment",
"years": [
1
],
"who": "students at 1890 land-grant universities",
"dates": "scholarship + internship",
"paid": true,
"url": "https://www.usda.gov/about-usda/working-usda/usda-1890-national-scholars-program"
},
{
"name": "USDA Internships (Pathways)",
"org": "USDA",
"field": "Agriculture & environment",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"paid": true,
"url": "https://usda.gov/Internships"
},
{
"name": "SEO Career",
"org": "Sponsors for Educational Opportunity",
"field": "Any field",
"years": [
1,
2,
3
],
"who": "all welcome; serves underrepresented students",
"opens": 10,
"closes": 4,
"dates": "summer internship with partner firm + NYC summit",
"paid": true,
"url": "https://career.seo-usa.org",
"sure": true
},
{
"name": "MLT Career Prep",
"org": "Management Leadership for Tomorrow",
"field": "Any field",
"years": [
2
],
"who": "lived experience with inequitable access",
"usOnly": true,
"closes": 1,
"dates": "20+ months, sophomore to senior year",
"url": "https://mlt.org/career-prep/",
"sure": true
},
{
"name": "MLT Ascend",
"org": "Management Leadership for Tomorrow",
"field": "Any field",
"years": [
1
],
"who": "first-gen or low-income; nomination required",
"opens": 6,
"closes": 9,
"dates": "career accelerator",
"url": "https://mlt.org"
},
{
"name": "INROADS Internship Program",
"org": "INROADS",
"field": "Any field",
"years": [
1,
2,
3
],
"who": "open to all; serves underrepresented talent",
"dates": "multi-year paid summer internships",
"paid": true,
"url": "https://inroads.org/internships-program/"
},
{
"name": "HACU National Internship Program (HNIP)",
"org": "Hispanic Association of Colleges and Universities",
"field": "Any field",
"years": [
1,
2,
3,
4
],
"closes": 2,
"dates": "summer Jun 1-Aug 7, 2026; also fall/spring",
"paid": true,
"url": "https://www.hacu.net/hnip"
},
{
"name": "TRIALS",
"org": "AT Foundation / NYU Law & Harvard Law",
"field": "Law",
"years": [
3,
4
],
"who": "Undergraduates of modest means",
"opens": 10,
"closes": 1,
"dates": "Jun 26 - Aug 1, 2027 at NYU Law (5 weeks)",
"url": "https://trials.atfoundation.org/program",
"sure": true
},
{
"name": "Duke PreLaw Fellowship (PLUS)",
"org": "Duke Law",
"field": "Law",
"years": [
1,
2
],
"opens": 1,
"dates": "Four weeks in summer (2026: May 31 - Jun 26)",
"url": "https://law.duke.edu/plusprogram/"
},
{
"name": "ASCEND Pre-Law Summer Institute",
"org": "USC Gould School of Law",
"field": "Law",
"years": [
1,
2,
3
],
"opens": 2,
"closes": 3,
"dates": "Jul 11 - 31, 2027",
"url": "https://gould.usc.edu/academics/degrees/jd/ascend-pre-law-summer-institute",
"sure": true
},
{
"name": "Summer Pre-Law Academy",
"org": "Boston University School of Law",
"field": "Law",
"years": [
3,
4
],
"opens": 12,
"closes": 2,
"dates": "Jun 7 - Jul 1, 2027",
"url": "https://www.bu.edu/law/?p=95653",
"sure": true
},
{
"name": "Donald J. Weidner Summer for Undergraduates",
"org": "Florida State University College of Law",
"field": "Law",
"years": [
1,
2,
3,
4
],
"opens": 11,
"closes": 3,
"dates": "Starts Jun 2, 2027 (about 3 weeks)",
"url": "https://law.fsu.edu/slp",
"sure": true
},
{
"name": "Summer Research Early Identification Program (SR-EIP)",
"org": "The Leadership Alliance",
"field": "Science research",
"years": [
1,
2,
3
],
"usOnly": true,
"opens": 11,
"closes": 2,
"dates": "8-10 weeks, summer 2027",
"url": "https://theleadershipalliance.org/summer-research-early-identification-program",
"sure": true
},
{
"name": "Undergraduate Research Program (URP)",
"org": "Cold Spring Harbor Laboratory",
"field": "Science research",
"years": [
2,
3
],
"closes": 1,
"dates": "Jun 7 - Aug 7, 2027",
"url": "https://www.cshl.edu/education/undergraduate-research-program/",
"sure": true
},
{
"name": "Mickey Leland Energy Fellowship (MLEF)",
"org": "U.S. Department of Energy / ORISE",
"field": "Energy",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"opens": 9,
"closes": 1,
"dates": "10 weeks, summer 2027",
"url": "https://orise.orau.gov/mlef/applicants/index.html",
"sure": true
},
{
"name": "Careers in Energy Student Conference",
"org": "Dominion Energy",
"field": "Energy",
"years": [
1,
2,
3
],
"closes": 6,
"dates": "Richmond, VA (2026: Sep 29 - Oct 1)",
"url": "https://careers.dominionenergy.com/lp/Careers%20in%20Energy%20/3354ba0f38a428e4"
},
{
"name": "Summer Internships",
"org": "Evergy",
"field": "Energy",
"years": [
1,
2,
3,
4
],
"opens": 2,
"dates": "Summer 2027",
"url": "https://www.evergy.com/careers/internships"
},
{
"name": "Summer Internships",
"org": "WEC Energy Group",
"field": "Energy",
"years": [
2,
3,
4
],
"opens": 9,
"dates": "Summer 2027, Milwaukee; $23-28/hr",
"url": "https://www.wecenergygroup.com/careers/"
},
{
"name": "Engineer Summer Intern/Co-op",
"org": "PPL Corporation",
"field": "Energy",
"years": [
2,
3,
4
],
"opens": 9,
"closes": 10,
"dates": "Summer 2027; $23-28/hr",
"url": "https://www.pplweb.com/careers/"
},
{
"name": "Teach For America Corps",
"org": "Teach For America",
"field": "Education & nonprofit",
"years": [
4
],
"usOnly": true,
"closes": 2,
"dates": "Two-year paid teaching placement from summer 2027",
"url": "https://www.teachforamerica.org/join-tfa/application-process"
},
{
"name": "Ignite Fellowship",
"org": "Teach For America",
"field": "Education & nonprofit",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"opens": 1,
"dates": "Fall cohort, part-time virtual tutoring (3-5 hrs/week)",
"url": "https://www.teachforamerica.org/ignite",
"sure": true
},
{
"name": "Literacy Fellowship",
"org": "Memphis Teacher Residency",
"field": "Education & nonprofit",
"years": [
1,
2,
3,
4
],
"closes": 2,
"dates": "Jun 6 - Jul 2, 2027, Memphis",
"url": "https://memphistr.org/literacyfellowship",
"sure": true
},
{
"name": "STEM Fellowship",
"org": "Memphis Teacher Residency",
"field": "Education & nonprofit",
"years": [
2,
3
],
"who": "Students of color",
"closes": 2,
"dates": "Jun 6 - Jul 2, 2027, Memphis",
"url": "https://memphistr.org/stemfellowship",
"sure": true
},
{
"name": "Summer Teaching Fellowship",
"org": "Generation Teach",
"field": "Education & nonprofit",
"years": [
1,
2,
3,
4
],
"closes": 1,
"dates": "Summer, about 5 weeks",
"url": "https://www.generationteach.org"
},
{
"name": "NextGen Summer Policy Academy",
"org": "Volcker Alliance",
"field": "Government & policy",
"years": [
3
],
"closes": 12,
"dates": "Jun 14 - Jul 3, 2027",
"url": "https://www.volckeralliance.org/initiatives/next-generation-service-corps-summer-policy-academy",
"sure": true
},
{
"name": "IRTS Summer Fellowship",
"org": "International Radio & Television Society Foundation",
"field": "Marketing",
"years": [
3,
4
],
"closes": 1,
"dates": "Jun 6 - Aug 7, 2027, NYC",
"url": "https://irtsfoundation.org/academic-programs/irts-summer-fellowship-program/",
"sure": true
},
{
"name": "MADE Internship Program",
"org": "Advertising Educational Foundation",
"field": "Marketing",
"years": [
3,
4
],
"closes": 2,
"dates": "Summer paid agency internship",
"url": "https://aef.com/building-talent/made/made-internship-program/made-students/"
},
{
"name": "LAGRANT Foundation Undergraduate Scholarship",
"org": "The LAGRANT Foundation",
"field": "Marketing",
"years": [
1,
2,
3
],
"who": "Ethnic minority students",
"usOnly": true,
"closes": 2,
"dates": "Scholarship plus mentoring",
"url": "https://www.lagrantfoundation.org"
},
{
"name": "T. Howard Foundation Internship",
"org": "T. Howard Foundation",
"field": "Arts & media",
"years": [
2,
3,
4
],
"who": "Diverse students",
"usOnly": true,
"opens": 8,
"closes": 12,
"dates": "Paid media internships the following summer",
"url": "https://www.t-howard.org/students/",
"sure": true
},
{
"name": "EPP/MSI Undergraduate Scholarship",
"org": "NOAA",
"field": "Agriculture & environment",
"years": [
2
],
"who": "Students at minority-serving institutions",
"usOnly": true,
"opens": 9,
"closes": 1,
"dates": "Two paid NOAA summer internships",
"url": "https://www.noaa.gov/eppmsi-undergraduate-scholarship-program",
"sure": true
},
{
"name": "SOAR-REEU",
"org": "University of Minnesota (USDA NIFA)",
"field": "Agriculture & environment",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"opens": 11,
"closes": 1,
"dates": "Jun 7 - Aug 13, 2027",
"url": "https://cfans.umn.edu/about/diversity-inclusion/undergrad/SOAR-REEU",
"sure": true
},
{
"name": "USDA REEU",
"org": "Cal State LA",
"field": "Agriculture & environment",
"years": [
1,
2,
3,
4
],
"opens": 12,
"dates": "Jun 13 - Aug 13, 2027",
"url": "https://www.calstatela.edu/centers/usda-reeu"
},
{
"name": "Scientists in Parks",
"org": "Geological Society of America / National Park Service",
"field": "Agriculture & environment",
"years": [
1,
2,
3,
4
],
"usOnly": true,
"opens": 12,
"dates": "Positions start May - Sep 2027",
"url": "https://www.scientistsinparks.org/how-to-apply"
},
{
"name": "SEO Career Commercial Real Estate",
"org": "SEO / PREA Foundation",
"field": "Real estate",
"years": [
1,
2,
3
],
"who": "Underrepresented students of color",
"opens": 10,
"closes": 4,
"dates": "Paid summer internship (externships for first-years and sophomores)",
"url": "https://career.seo-usa.org/real-estate/"
},
{
"name": "CREST (Commercial Real Estate Success Training)",
"org": "CREST Boston",
"field": "Real estate",
"years": [
2,
3,
4
],
"who": "People of color and women",
"closes": 3,
"dates": "Paid Boston-area summer internship",
"url": "https://graduate.career.babson.edu/resources/crest/"
},
{
"name": "360 Summer Internship",
"org": "Colliers Milwaukee",
"field": "Real estate",
"years": [
2,
3
],
"closes": 10,
"dates": "May - Aug, Milwaukee",
"url": "https://view.ceros.com/colliers-milwaukee/360internship/p/1"
}
];
