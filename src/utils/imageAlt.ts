/**
 * Descriptions, for screen readers, of pictures in the imported WordPress
 * content that carry information but came without a description of their own.
 * cleanHtml.ts puts them in; a description typed in the content itself wins.
 *
 * To add one: the file's place under /wp/wp-content/uploads/, without the size
 * WordPress adds to the name ("-300x200"), then a plain sentence.
 */
const IMAGE_ALT: Record<string, string> = {
  // Logos
  '2017/02/Final-logo-Transparent-Background.png': 'Richmond Rockets Speed Skating logo',
  '2017/03/herbaland720.png': 'Herbaland Naturals Inc. logo',
  '2020/09/jumpstart-logo.jpg': 'Canadian Tire Jumpstart',
  '2022/04/logo_SSBC-small.png': 'Speed Skating BC',
  '2022/04/logo_SSC-small-tagline.png': 'Speed Skating Canada',
  '2022/07/intact-insurance-logo-lg-size.png': 'Intact Insurance logo',
  '2022/12/BC-Cup-Logo.png': 'Short Track BC Cup, Richmond 2022, logo',

  // Meet pages
  '2023/02/warmup-group1.png':
    'Warm-up group 1 list, 7:00 to 7:10 am: Neo-Junior, Junior, Open Senior and Open Master skaters, with helmet number and club',
  '2023/02/warmup-group2.png':
    'Warm-up group 2 list, 7:11 to 7:21 am: Neo-Junior, Junior, Open Senior and Open Master skaters, with helmet number and club',
  '2023/02/warmup-group3.png':
    'Warm-up group 3 list, 7:22 to 7:32 am: Pre-Youth, Youth and Child skaters, with helmet number and club',
  '2023/02/warmup-group4.png':
    'Warm-up group 4 list, 7:33 to 7:43 am: Pre-Youth, Youth and Child skaters, with helmet number and club',
  '2023/02/warmup-group5.png':
    'Warm-up group 5 list, 7:44 to 7:54 am: Pre-Youth, Youth and Child skaters, with helmet number and club',
  '2023/02/Skaters-Div-1.png':
    'Division 1 skater list: Neo-Junior, Junior, Open Senior and Open Master, 111.2 m track. Distances: 1500 m, 500 m, 3000 m relay and 1000 m, 777 m, 500 m',
  '2023/02/Skaters-Div-2.png':
    'Division 2 skater list: Youth, 100 m track. Distances: 1500 m, 400 m, 2000 m relay and 800 m, 400 m',
  '2023/02/Skaters-Div-3.png':
    'Division 3 skater list: Pre-Youth, 100 m track. Distances: 1200 m, 400 m, 2000 m relay and 800 m, 400 m',
  '2023/02/Skaters-Div-4.png': 'Division 4 skater list: Child, 100 m track. Distances: 800 m, 200 m, 400 m, 200 m',
  '2023/02/Skaters-Div-5.png':
    'Division 5 skater list: Active Starts, 100 m track. Distances: 400 m, 200 m, 400 m, 100 m',
  '2023/02/RACE-SCHEDULE-Draft-final-PUBLIC.png':
    'Race schedule, Richmond Rockets Oval Challenge, February 18, 2023: warm-up 7:00 to 7:55, coaches meeting 7:30, flood 8:00 to 8:20, then races 1 to 122 in four rounds by division, with lunch after race 65',
  '2024/01/size-chart.png':
    'Adult size chart, finished garment in inches. Full chest: S 36, M 40, L 44, XL 48, 2XL 52, 3XL 56, 4XL 60, 5XL 64, 6XL 68. Body length: S 28, then 1 inch more for each size up to 6XL 36. Sleeve length: S 16 3/4, then 1 inch more for each size up to 6XL 24 3/4',
  '2026/03/Screenshot-2026-03-09-213546.png':
    'Short Track Championships Richmond 2026, official merchandise pre-sale: belt bags in black, cream and tan with the event logo',

  // Skate sharpening tutorial and skate care
  '2017/08/jig1.jpg': 'A pair of speed skates clamped upside down in a red sharpening jig',
  '2017/08/jig2.jpg': 'Sharpening stone lying across both blades in the jig; a finger points diagonally up and to the right',
  '2017/08/jig3.jpg': 'Sharpening stone lying across both blades in the jig; a finger points diagonally up and to the left',
  '2017/08/jig4.jpg': 'Fingers holding the small de-burring tool square against the edge of a skate blade',
  '2017/08/dmt-10.jpg': 'Diamond sharpening stone with a blue dot in one corner, the coarse side',
  '2021/09/correct-holding-skates.png': 'Correct: skates carried by the boots, blades down and covered with blade guards',
  '2021/09/wrong-holding-skates-wrong.png': 'Wrong: skates held by their bare blades',

  // Other
  '2019/09/2019-Sept.png': 'Club events calendar, September 2019',
  '2019/09/2019-Oct.png': 'Club events calendar, October 2019',
  '2019/09/2019-Nov.png': 'Club events calendar, November 2019',
  '2019/09/2019-Dec.png': 'Club events calendar, December 2019',
  '2022/04/20220123_185359.jpg': 'The Richmond Olympic Oval lit up at night',
  '2023/07/image002.png':
    'Memorial card with three photos: “You will be forever missed… but the memories will be forever in our hearts!”',
};

/** The description of a picture, from any of its sizes; undefined if none is written. */
export function imageAlt(src: string): string | undefined {
  const file = src.split('/uploads/')[1]?.replace(/-\d+x\d+(?=\.\w+$)/, '');
  return file ? IMAGE_ALT[file] : undefined;
}

/** Names for embedded frames that came without one: the first match wins. */
const FRAME_TITLES: [part: string, title: string][] = [
  ['132OWQIsHtVS-6ADZZCxaFOi1hUUhUVOs5cqAfi1vJUc', 'Protective equipment requirements'],
  ['docs.google.com/forms', 'Form'],
  ['docs.google.com', 'Embedded document'],
  ['calendar.google.', 'Calendar'],
  ['google.com/maps', 'Map'],
  ['maps.google.', 'Map'],
  ['youtu', 'Video'],
  ['vimeo.com', 'Video'],
];

export function frameTitle(src: string): string {
  return FRAME_TITLES.find(([part]) => src.includes(part))?.[1] ?? 'Embedded content';
}
