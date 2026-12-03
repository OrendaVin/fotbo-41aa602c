// Seed script: populate the `locations` collection with Ukrainian regions and cities.
// Run once: node scripts/seed-locations.mjs
import { readFileSync, writeFileSync } from 'fs'

const db = JSON.parse(readFileSync('db.json', 'utf8'))

const locations = [
  // Київська область
  { id: '1', region: 'Київська', city: 'Київ', order: 1 },
  { id: '2', region: 'Київська', city: 'Біла Церква', order: 2 },
  { id: '3', region: 'Київська', city: 'Бровари', order: 3 },
  { id: '4', region: 'Київська', city: 'Бориспіль', order: 4 },
  { id: '5', region: 'Київська', city: 'Ірпінь', order: 5 },
  // Львівська область
  { id: '6', region: 'Львівська', city: 'Львів', order: 1 },
  { id: '7', region: 'Львівська', city: 'Дрогобич', order: 2 },
  { id: '8', region: 'Львівська', city: 'Червоноград', order: 3 },
  { id: '9', region: 'Львівська', city: 'Стрий', order: 4 },
  // Одеська область
  { id: '10', region: 'Одеська', city: 'Одеса', order: 1 },
  { id: '11', region: 'Одеська', city: 'Ізмаїл', order: 2 },
  { id: '12', region: 'Одеська', city: 'Чорноморськ', order: 3 },
  // Харківська область
  { id: '13', region: 'Харківська', city: 'Харків', order: 1 },
  { id: '14', region: 'Харківська', city: 'Лозова', order: 2 },
  // Дніпропетровська область
  { id: '15', region: 'Дніпропетровська', city: 'Дніпро', order: 1 },
  { id: '16', region: 'Дніпропетровська', city: 'Кривий Ріг', order: 2 },
  { id: '17', region: 'Дніпропетровська', city: 'Каменське', order: 3 },
  // Запорізька область
  { id: '18', region: 'Запорізька', city: 'Запоріжжя', order: 1 },
  { id: '19', region: 'Запорізька', city: 'Мелітополь', order: 2 },
  // Вінницька область
  { id: '20', region: 'Вінницька', city: 'Вінниця', order: 1 },
  { id: '21', region: 'Вінницька', city: 'Жмеринка', order: 2 },
  // Полтавська область
  { id: '22', region: 'Полтавська', city: 'Полтава', order: 1 },
  { id: '23', region: 'Полтавська', city: 'Кременчук', order: 2 },
  // Чернівецька область
  { id: '24', region: 'Чернівецька', city: 'Чернівці', order: 1 },
  // Івано-Франківська область
  { id: '25', region: 'Івано-Франківська', city: 'Івано-Франківськ', order: 1 },
  { id: '26', region: 'Івано-Франківська', city: 'Калуш', order: 2 },
  // Тернопільська область
  { id: '27', region: 'Тернопільська', city: 'Тернопіль', order: 1 },
  // Закарпатська область
  { id: '28', region: 'Закарпатська', city: 'Ужгород', order: 1 },
  { id: '29', region: 'Закарпатська', city: 'Мукачево', order: 2 },
  // Рівненська область
  { id: '30', region: 'Рівненська', city: 'Рівне', order: 1 },
  // Миколаївська область
  { id: '31', region: 'Миколаївська', city: 'Миколаїв', order: 1 },
  // Херсонська область
  { id: '32', region: 'Херсонська', city: 'Херсон', order: 1 },
  // Черкаська область
  { id: '33', region: 'Черкаська', city: 'Черкаси', order: 1 },
  { id: '34', region: 'Черкаська', city: 'Умань', order: 2 },
  // Житомирська область
  { id: '35', region: 'Житомирська', city: 'Житомир', order: 1 },
  // Сумська область
  { id: '36', region: 'Сумська', city: 'Суми', order: 1 },
  // Чернігівська область
  { id: '37', region: 'Чернігівська', city: 'Чернігів', order: 1 },
  // Кіровоградська область
  { id: '38', region: 'Кіровоградська', city: 'Кропивницький', order: 1 },
  // Волинська область
  { id: '39', region: 'Волинська', city: 'Луцьк', order: 1 },
  // Хмельницька область
  { id: '40', region: 'Хмельницька', city: 'Хмельницький', order: 1 },
]

db.locations = locations
writeFileSync('db.json', JSON.stringify(db, null, 2))
console.log(`Seeded ${locations.length} locations`)