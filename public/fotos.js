const SHOTS = [
  ['RitaE', 'spätzle-pasta-kochen-mehl-eier-7095733', ['kw-1237', 'kw-4095', 'kw-1238', 'kw-3763']],
  ['Hans', 'spätzle-nudeln-teigwaren-6004', ['kw-1232', 'kw-37312']],
  ['moerschy', 'suppe-suppentopf-spätzle-595256', ['kw-30116', 'kw-28753']],
  ['RitaE', 'käsespätzle-spätzle-käse-174858', ['kw-1680']],
  ['b_chris', 'bayern-allgäu-tradition-kässpatzen-5372559', ['kw-4100']],
  ['RitaE', 'käsespätzle-gericht-essen-lecker-1228906', ['kw-1260']],
  [null, 'käsespätzle-kässpätzle-käsknöpfe-4759509', ['kw-11373']],
  ['moerschy', 'käsespätzle-schwäbisch-579077', ['kw-4099']],
  ['Engin_Akyurt', 'lahmacun-pita-brot-teig-knusprig-6235579', ['kw-3117', 'kw-16869']],
];

const DRAWN_AFTER = {
  'kw-1232': ['kw-30992', 'kw-4097', 'kw-1239', 'kw-1328', 'kw-28200', 'kw-57303', 'kw-32808', 'kw-46268', 'kw-16501', 'kw-1236', 'kw-18678', 'kw-16392'],
  'kw-30116': ['kw-55965'],
  'kw-1680': ['kw-51458', 'kw-23926'],
};

export const PHOTOS = new Map(SHOTS.flatMap(([by, page, ids]) => ids.map((id) => [id, { by, page: `https://pixabay.com/de/photos/${encodeURIComponent(page)}/` }])));
export const TEMPLATES = new Map(Object.entries(DRAWN_AFTER).flatMap(([photo, ids]) => ids.map((id) => [id, PHOTOS.get(photo)])));
