import type { Album, Shape } from './types';

// Stand-in catalogue until the iTunes Search API is wired up. Covers are abstract
// colour-and-shape placeholders, not the real artwork.
const A = (id: string, title: string, artist: string, year: number, genre: string, bg: string, fg: string, shape: Shape): Album => ({
  id, title, artist, year, genre, cover: { bg, fg, shape }
});

export const CATALOG: Album[] = [
  // Alex's corner
  A('revolver', 'Revolver', 'The Beatles', 1966, 'Psychedelic pop', '#F2EFE8', '#1B1B1E', 'ring'),
  A('abbey-road', 'Abbey Road', 'The Beatles', 1969, 'Rock', '#4E7FA8', '#E9D8A6', 'bar'),
  A('rubber-soul', 'Rubber Soul', 'The Beatles', 1965, 'Folk rock', '#5A3E2B', '#D8B27A', 'arch'),
  A('white-album', 'The Beatles (White Album)', 'The Beatles', 1968, 'Rock', '#ECEAE4', '#C9C6CF', 'inset'),
  A('vu-nico', 'The Velvet Underground & Nico', 'The Velvet Underground', 1967, 'Art rock', '#F3EFE3', '#F2C230', 'arch'),
  A('wlwh', 'White Light/White Heat', 'The Velvet Underground', 1968, 'Noise rock', '#101012', '#3A3A40', 'diag'),
  A('vu-1969', 'The Velvet Underground', 'The Velvet Underground', 1969, 'Art rock', '#1C1C20', '#8F8A80', 'half'),
  A('loaded', 'Loaded', 'The Velvet Underground', 1970, 'Rock', '#7A2E3A', '#E9D8A6', 'dot'),
  A('stooges', 'The Stooges', 'The Stooges', 1969, 'Proto-punk', '#2A2A2E', '#C8A24A', 'stripes'),
  A('fun-house', 'Fun House', 'The Stooges', 1970, 'Proto-punk', '#C2441F', '#FFB547', 'circle'),
  A('raw-power', 'Raw Power', 'Iggy and the Stooges', 1973, 'Proto-punk', '#1B1B1E', '#E8E1D3', 'half'),
  A('doors', 'The Doors', 'The Doors', 1967, 'Psychedelic rock', '#3B2A22', '#D9A066', 'circle'),
  A('strange-days', 'Strange Days', 'The Doors', 1967, 'Psychedelic rock', '#2E3A4A', '#C9A0B4', 'dot'),
  A('la-woman', 'L.A. Woman', 'The Doors', 1971, 'Blues rock', '#B8A07E', '#3B3127', 'bar'),
  A('beggars', 'Beggars Banquet', 'The Rolling Stones', 1968, 'Rock', '#E8E1D3', '#7A2E3A', 'inset'),
  A('let-it-bleed', 'Let It Bleed', 'The Rolling Stones', 1969, 'Rock', '#5B2A3C', '#F2A65A', 'ring'),
  A('sticky', 'Sticky Fingers', 'The Rolling Stones', 1971, 'Rock', '#6B7A8F', '#E8E1D3', 'stripes'),
  A('exile', 'Exile on Main St.', 'The Rolling Stones', 1972, 'Rock', '#2B2B30', '#D9C5A0', 'inset'),
  A('marquee-moon', 'Marquee Moon', 'Television', 1977, 'Post-punk', '#1A1A1E', '#E4572E', 'diag'),
  A('transformer', 'Transformer', 'Lou Reed', 1972, 'Glam rock', '#111114', '#C9C6CF', 'circle'),
  A('forever-changes', 'Forever Changes', 'Love', 1967, 'Psychedelic folk', '#D96C4A', '#3E4E3A', 'arch'),
  A('kick-out', 'Kick Out the Jams', 'MC5', 1969, 'Proto-punk', '#7A1F1F', '#F5F3EF', 'bar'),
  A('village-green', 'The Kinks Are the Village Green Preservation Society', 'The Kinks', 1968, 'Pop rock', '#3E4E3A', '#E9D8A6', 'half'),
  A('number-one', '#1 Record', 'Big Star', 1972, 'Power pop', '#C83A3A', '#F2EFE8', 'dot'),

  // Deandra's corner
  A('fishmonger', 'fishmonger', 'underscores', 2021, 'Hyperpop', '#6FB7C9', '#1B2A3A', 'circle'),
  A('wallsocket', 'Wallsocket', 'underscores', 2023, 'Hyperpop', '#2F5D3A', '#F2C14E', 'inset'),
  A('7g', '7G', 'A. G. Cook', 2020, 'Electronic', '#1E1E24', '#7DA6FF', 'stripes'),
  A('apple', 'Apple', 'A. G. Cook', 2020, 'Hyperpop', '#C9D7E8', '#3A4A6A', 'circle'),
  A('britpop', 'Britpop', 'A. G. Cook', 2024, 'Hyperpop', '#D7D2C8', '#C83A3A', 'diag'),
  A('oil', 'Oil of Every Pearl’s Un-Insides', 'SOPHIE', 2018, 'Experimental pop', '#E6B8C9', '#5A2E4A', 'ring'),
  A('product', 'Product', 'SOPHIE', 2015, 'Bubblegum bass', '#F2EFE8', '#E04A8A', 'dot'),
  A('sophie-2024', 'SOPHIE', 'SOPHIE', 2024, 'Electronic', '#2A1E3A', '#E6B8C9', 'arch'),
  A('cc1', 'Crystal Castles', 'Crystal Castles', 2008, 'Electronic', '#0E0E10', '#E8E1D3', 'diag'),
  A('cc2', 'Crystal Castles (II)', 'Crystal Castles', 2010, 'Electronic', '#3A3A44', '#9CC5E8', 'half'),
  A('cc3', 'Crystal Castles (III)', 'Crystal Castles', 2012, 'Electronic', '#1C2026', '#8FA3B0', 'ring'),
  A('1000-gecs', '1000 gecs', '100 gecs', 2019, 'Hyperpop', '#5DBB63', '#1B1B1E', 'circle'),
  A('10000-gecs', '10,000 gecs', '100 gecs', 2023, 'Hyperpop', '#7A4E8C', '#9CE37D', 'stripes'),
  A('pop2', 'Pop 2', 'Charli XCX', 2017, 'Hyperpop', '#E8E1D3', '#C9A0B4', 'inset'),
  A('hifn', 'how i’m feeling now', 'Charli XCX', 2020, 'Hyperpop', '#1E1E24', '#E8E1D3', 'bar'),
  A('brat', 'Brat', 'Charli XCX', 2024, 'Club pop', '#8ACE00', '#1B1B1E', 'bar'),
  A('flamboyant', 'Flamboyant', 'Dorian Electra', 2019, 'Hyperpop', '#C83A7A', '#F2C14E', 'ring'),
  A('harlecore', 'Harlecore', 'Danny L Harle', 2021, 'Electronic', '#5AC8E8', '#F2EFE8', 'diag'),
  A('census', 'Census Designated', 'Jane Remover', 2023, 'Shoegaze', '#3A4A5A', '#B8C4CC', 'half'),
  A('bonito', 'Bonito Generation', 'Kero Kero Bonito', 2016, 'Bubblegum pop', '#F2C14E', '#4E7FA8', 'circle'),

  // Common ground
  A('hounds', 'Hounds of Love', 'Kate Bush', 1985, 'Art pop', '#5B2A3C', '#F2A65A', 'circle'),
  A('kid-a', 'Kid A', 'Radiohead', 2000, 'Electronic', '#111114', '#E4572E', 'dot'),
  A('loveless', 'Loveless', 'My Bloody Valentine', 1991, 'Shoegaze', '#C83A7A', '#F2A6C8', 'diag'),
  A('blonde', 'Blonde', 'Frank Ocean', 2016, 'R&B', '#5E6B2E', '#F2A65A', 'arch'),
  A('promises', 'Promises', 'Floating Points, Pharoah Sanders & LSO', 2021, 'Jazz', '#1F3B57', '#E9D8A6', 'circle'),
  A('in-rainbows', 'In Rainbows', 'Radiohead', 2007, 'Art rock', '#2F5D8A', '#9CC5E8', 'half'),
  A('discovery', 'Discovery', 'Daft Punk', 2001, 'French house', '#1B1B1E', '#D9D6DE', 'arch'),
  A('homogenic', 'Homogenic', 'Björk', 1997, 'Art pop', '#3E4E3A', '#D9C5A0', 'arch')
];

const byId = new Map(CATALOG.map((a) => [a.id, a]));

export function album(id: string): Album {
  const a = byId.get(id);
  if (!a) throw new Error(`Unknown album ${id}`);
  return a;
}

export function searchCatalog(q: string): Album[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return CATALOG.filter((a) => `${a.title} ${a.artist}`.toLowerCase().includes(s)).slice(0, 20);
}

export function serviceLinks(a: Album) {
  const q = encodeURIComponent(`${a.artist} ${a.title}`);
  return [
    { name: 'Spotify', href: `https://open.spotify.com/search/${q}` },
    { name: 'Apple Music', href: `https://music.apple.com/search?term=${q}` },
    { name: 'YouTube', href: `https://music.youtube.com/search?q=${q}` }
  ];
}
