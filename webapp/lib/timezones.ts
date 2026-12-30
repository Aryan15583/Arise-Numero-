// Timezone choices on Book a Reading, grouped by region and labelled by
// country so people find theirs quickly. The value saved with a booking is
// the standard IANA timezone id (shown as-is in Admin → Bookings).
// Offsets are standard time / daylight saving time where the country uses it.

export type TimezoneOption = { value: string; label: string };
export type TimezoneGroup = { region: string; zones: TimezoneOption[] };

export const OTHER_TIMEZONE = "Other";

export const TIMEZONE_GROUPS: TimezoneGroup[] = [
  {
    region: "India & South Asia",
    zones: [
      { value: "Asia/Kolkata", label: "India (IST, UTC+5:30)" },
      { value: "Asia/Kathmandu", label: "Nepal (NPT, UTC+5:45)" },
      { value: "Asia/Colombo", label: "Sri Lanka (UTC+5:30)" },
      { value: "Asia/Dhaka", label: "Bangladesh (UTC+6)" },
      { value: "Asia/Thimphu", label: "Bhutan (UTC+6)" },
      { value: "Asia/Karachi", label: "Pakistan (PKT, UTC+5)" },
      { value: "Indian/Maldives", label: "Maldives (UTC+5)" },
    ],
  },
  {
    region: "Middle East",
    zones: [
      { value: "Asia/Dubai", label: "United Arab Emirates (GST, UTC+4)" },
      { value: "Asia/Muscat", label: "Oman (GST, UTC+4)" },
      { value: "Asia/Qatar", label: "Qatar (UTC+3)" },
      { value: "Asia/Bahrain", label: "Bahrain (UTC+3)" },
      { value: "Asia/Kuwait", label: "Kuwait (UTC+3)" },
      { value: "Asia/Riyadh", label: "Saudi Arabia (UTC+3)" },
      { value: "Europe/Istanbul", label: "Turkey (TRT, UTC+3)" },
      { value: "Asia/Jerusalem", label: "Israel (UTC+2/+3)" },
    ],
  },
  {
    region: "East & Southeast Asia",
    zones: [
      { value: "Asia/Singapore", label: "Singapore (SGT, UTC+8)" },
      { value: "Asia/Kuala_Lumpur", label: "Malaysia (MYT, UTC+8)" },
      { value: "Asia/Bangkok", label: "Thailand (ICT, UTC+7)" },
      { value: "Asia/Ho_Chi_Minh", label: "Vietnam (ICT, UTC+7)" },
      { value: "Asia/Jakarta", label: "Indonesia – Jakarta (WIB, UTC+7)" },
      { value: "Asia/Manila", label: "Philippines (PHT, UTC+8)" },
      { value: "Asia/Hong_Kong", label: "Hong Kong (HKT, UTC+8)" },
      { value: "Asia/Shanghai", label: "China (CST, UTC+8)" },
      { value: "Asia/Taipei", label: "Taiwan (UTC+8)" },
      { value: "Asia/Tokyo", label: "Japan (JST, UTC+9)" },
      { value: "Asia/Seoul", label: "South Korea (KST, UTC+9)" },
    ],
  },
  {
    region: "Europe",
    zones: [
      { value: "Europe/London", label: "United Kingdom (GMT/BST, UTC+0/+1)" },
      { value: "Europe/Dublin", label: "Ireland (UTC+0/+1)" },
      { value: "Europe/Lisbon", label: "Portugal (WET/WEST, UTC+0/+1)" },
      { value: "Europe/Paris", label: "France (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Berlin", label: "Germany (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Amsterdam", label: "Netherlands (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Brussels", label: "Belgium (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Madrid", label: "Spain (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Rome", label: "Italy (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Zurich", label: "Switzerland (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Vienna", label: "Austria (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Stockholm", label: "Sweden (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Oslo", label: "Norway (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Copenhagen", label: "Denmark (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Warsaw", label: "Poland (CET/CEST, UTC+1/+2)" },
      { value: "Europe/Athens", label: "Greece (EET/EEST, UTC+2/+3)" },
      { value: "Europe/Helsinki", label: "Finland (EET/EEST, UTC+2/+3)" },
      { value: "Europe/Moscow", label: "Russia – Moscow (MSK, UTC+3)" },
    ],
  },
  {
    region: "Africa",
    zones: [
      { value: "Africa/Johannesburg", label: "South Africa (SAST, UTC+2)" },
      { value: "Africa/Nairobi", label: "Kenya (EAT, UTC+3)" },
      { value: "Africa/Dar_es_Salaam", label: "Tanzania (EAT, UTC+3)" },
      { value: "Africa/Kampala", label: "Uganda (EAT, UTC+3)" },
      { value: "Africa/Lagos", label: "Nigeria (WAT, UTC+1)" },
      { value: "Africa/Cairo", label: "Egypt (EET/EEST, UTC+2/+3)" },
      { value: "Indian/Mauritius", label: "Mauritius (MUT, UTC+4)" },
    ],
  },
  {
    region: "Americas",
    zones: [
      { value: "America/New_York", label: "USA & Canada – Eastern (ET, UTC-5/-4)" },
      { value: "America/Chicago", label: "USA & Canada – Central (CT, UTC-6/-5)" },
      { value: "America/Denver", label: "USA & Canada – Mountain (MT, UTC-7/-6)" },
      { value: "America/Phoenix", label: "USA – Arizona (MST, UTC-7)" },
      { value: "America/Los_Angeles", label: "USA & Canada – Pacific (PT, UTC-8/-7)" },
      { value: "America/Anchorage", label: "USA – Alaska (AKST/AKDT, UTC-9/-8)" },
      { value: "Pacific/Honolulu", label: "USA – Hawaii (HST, UTC-10)" },
      { value: "America/Halifax", label: "Canada – Atlantic (AST/ADT, UTC-4/-3)" },
      { value: "America/St_Johns", label: "Canada – Newfoundland (NST/NDT, UTC-3:30/-2:30)" },
      { value: "America/Mexico_City", label: "Mexico – Central (CST, UTC-6)" },
      { value: "America/Sao_Paulo", label: "Brazil – Brasília (BRT, UTC-3)" },
      { value: "America/Argentina/Buenos_Aires", label: "Argentina (ART, UTC-3)" },
      { value: "America/Port_of_Spain", label: "Trinidad & Tobago (AST, UTC-4)" },
      { value: "America/Guyana", label: "Guyana (GYT, UTC-4)" },
    ],
  },
  {
    region: "Australia & Pacific",
    zones: [
      { value: "Australia/Sydney", label: "Australia – Sydney, Melbourne & Canberra (AEST/AEDT, UTC+10/+11)" },
      { value: "Australia/Brisbane", label: "Australia – Brisbane (AEST, UTC+10)" },
      { value: "Australia/Adelaide", label: "Australia – Adelaide (ACST/ACDT, UTC+9:30/+10:30)" },
      { value: "Australia/Perth", label: "Australia – Perth (AWST, UTC+8)" },
      { value: "Pacific/Auckland", label: "New Zealand (NZST/NZDT, UTC+12/+13)" },
      { value: "Pacific/Fiji", label: "Fiji (FJT, UTC+12)" },
    ],
  },
];

export const ALL_TIMEZONES: TimezoneOption[] = TIMEZONE_GROUPS.flatMap((g) => g.zones);

// Older names some browsers still report, and cities that keep the same
// clock as a listed zone (all year, daylight saving included).
const ALIASES: Record<string, string> = {
  "America/Toronto": "America/New_York",
  "America/Montreal": "America/New_York",
  "America/Detroit": "America/New_York",
  "America/Winnipeg": "America/Chicago",
  "America/Edmonton": "America/Denver",
  "America/Boise": "America/Denver",
  "America/Vancouver": "America/Los_Angeles",
  "America/Moncton": "America/Halifax",
  "Australia/Melbourne": "Australia/Sydney",
  "Australia/Hobart": "Australia/Sydney",
  "Asia/Kuching": "Asia/Kuala_Lumpur",
  "Europe/Kiev": "Europe/Helsinki",
  "Europe/Kyiv": "Europe/Helsinki",
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Dacca": "Asia/Dhaka",
  "Asia/Thimbu": "Asia/Thimphu",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Istanbul": "Europe/Istanbul",
  "Asia/Tel_Aviv": "Asia/Jerusalem",
  "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
  "Australia/ACT": "Australia/Sydney",
  "Australia/Canberra": "Australia/Sydney",
  "Australia/NSW": "Australia/Sydney",
  "Australia/Queensland": "Australia/Brisbane",
  "Australia/South": "Australia/Adelaide",
  "Australia/West": "Australia/Perth",
  "US/Eastern": "America/New_York",
  "US/Central": "America/Chicago",
  "US/Mountain": "America/Denver",
  "US/Pacific": "America/Los_Angeles",
  "US/Arizona": "America/Phoenix",
  "US/Alaska": "America/Anchorage",
  "US/Hawaii": "Pacific/Honolulu",
  "Canada/Atlantic": "America/Halifax",
  "Canada/Newfoundland": "America/St_Johns",
  "GB": "Europe/London",
  "Europe/Belfast": "Europe/London",
  "Eire": "Europe/Dublin",
  "NZ": "Pacific/Auckland",
  "Japan": "Asia/Tokyo",
  "Singapore": "Asia/Singapore",
  "Hongkong": "Asia/Hong_Kong",
  "PRC": "Asia/Shanghai",
  "ROK": "Asia/Seoul",
  "Egypt": "Africa/Cairo",
  "Turkey": "Europe/Istanbul",
  "Israel": "Asia/Jerusalem",
};

/** The listed timezone matching the visitor's browser timezone, or "". */
export function matchTimezone(browserTz: string): string {
  const tz = ALIASES[browserTz] || browserTz;
  return ALL_TIMEZONES.some((t) => t.value === tz) ? tz : "";
}
