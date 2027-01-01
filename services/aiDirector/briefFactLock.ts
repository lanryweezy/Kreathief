/**
 * Step 1: Strict Brief Fact Lock & Anti-Hallucination Gate.
 *
 * Extracts ONLY facts explicitly stated in the user's brief (event name, day,
 * calendar date, time, city, organization/church name, venue, guest speaker,
 * price, phone, url, email) and explicitly marks missing fields as forbidden
 * inventions so models NEVER make up a venue, guest preacher, or phone number.
 */

import type { Layer, TextLayer } from '../../types';

export interface LockedBriefFacts {
  rawBrief: string;
  eventName: string | null;
  day: string | null;
  date: string | null;
  time: string | null;
  city: string | null;
  organizationName: string | null;
  venue: string | null;
  guestSpeaker: string | null;
  price: string | null;
  phone: string | null;
  url: string | null;
  email: string | null;
  mustAppearExact: string[];
  forbiddenInventions: string[];
}

export interface FactLockAuditResult {
  passed: boolean;
  missingFacts: string[];
  inventedViolations: Array<{ kind: string; matchedText: string; layerId?: string }>;
  summary: string;
}

const DAY_OF_WEEK_RE = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
const DATE_RE =
  /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*[-–—]\s*\d{1,2}(?:st|nd|rd|th)?)?(?:,?\s+\d{4})?|\d{1,2}(?:st|nd|rd|th)?(?:\s*[-–—]\s*\d{1,2}(?:st|nd|rd|th)?)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s+\d{4})?|\d{1,2}\/\d{1,2}\/\d{2,4})\b/i;
const TIME_RE = /\b\d{1,2}(?::\d{2})?\s?(?:am|pm|AM|PM|WAT|GMT|EST|PST)\b/i;
const PRICE_RE = /(?:₦|NGN|USD|\$|£|€)\s?\d[\d,]*(?:\.\d{1,2})?(?:[kKmM])?\b/i;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}\b/;
const EMAIL_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i;
const URL_RE = /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z]{2,})+(?:\/[^\s,)"']*)?\b/i;

const KNOWN_CITIES = [
  'Lagos',
  'Abuja',
  'Port Harcourt',
  'Ibadan',
  'Kano',
  'Enugu',
  'Benin City',
  'Accra',
  'Nairobi',
  'Johannesburg',
  'Cape Town',
  'London',
  'New York',
  'Manchester',
  'Toronto',
  'Houston',
  'Atlanta',
  'Dubai',
  'Paris',
  'Milan',
  'Tokyo',
];

const VENUE_EXPLICIT_RE =
  /\b(?:venue[:\s]+|location[:\s]+|at\s+(?:the\s+)?)([A-Z][A-Za-z0-9\s,'&-]{3,55}?(?:Hall|Center|Centre|Auditorium|Arena|Cathedral|Grounds|Hotel|Civic|Square|Plaza|Street|Road|Avenue|Way|Plot\s+\d+[^\n,.]*))/i;

const SPEAKER_EXPLICIT_RE =
  /\b(?:ministering|preacher|guest\s+(?:speaker|preacher|minister)|featuring|hosted\s+by|speaker)[:\s]+([A-Z][A-Za-z.\s'-]{2,48}?)(?=[.,;\n]|$)/i;

const CHURCH_OR_ORG_NAME_RE =
  /\b([A-Z][A-Za-z'&-]+(?:\s+[A-Z][A-Za-z'&-]+){0,4}\s+(?:Church|Chapel|Ministry|Ministries|Parish|Assembly|Tabernacle|Cathedral|Fellowship|Foundation|Studio|Kitchen|Grill|House))\b/;

// Hallucination detectors used ONLY when the corresponding brief field is null
const INVENTED_SPEAKER_RE =
  /\b(?:pastor|rev\.?|reverend|bishop|apostle|prophet|evangelist|ministering:|guest\s+speaker|guest\s+preacher|dr\.\s+[A-Z][a-z]+)\b/i;
const INVENTED_VENUE_RE =
  /\b(?:plot\s+\d+|no\.?\s*\d+\s+[a-z]+\s+(?:street|road|avenue|way|close|crescent)|victoria\s+island|lekki\s+phase|ikeja\s+gra|surulere|yaba|ikoyi|covenant\s+hall|tafa?wa\s+balewa|landmark\s+centre|eko\s+hotel|auditorium\s+hall)\b/i;
const INVENTED_PHONE_RE = /\b(?:\+234|0[789][01]\d)[\s-]?\d{3,4}[\s-]?\d{4}\b/;

const KNOWN_COUNTRIES = [
  'Nigeria',
  'Ghana',
  'Kenya',
  'South Africa',
  'United Kingdom',
  'UK',
  'United States',
  'USA',
  'Canada',
  'UAE',
  'France',
  'Italy',
  'Japan',
  'Germany',
];

function extractCity(text: string): string | null {
  for (const city of KNOWN_CITIES) {
    const withCountryPattern = new RegExp(
      `\\b(${city.replace(/\s+/g, '\\s+')})(?:,\\s*(${KNOWN_COUNTRIES.map((c) => c.replace(/\s+/g, '\\s+')).join('|')}))?\\b`,
      'i'
    );
    const match = text.match(withCountryPattern);
    if (match) {
      return match[2] ? `${city}, ${match[2]}` : city;
    }
  }
  const inCityMatch = text.match(/\bin\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/);
  if (inCityMatch && !DAY_OF_WEEK_RE.test(inCityMatch[1])) {
    return inCityMatch[1].trim();
  }
  return null;
}

function extractEventName(text: string): string | null {
  const clean = text.trim();
  if (!clean) {
    return null;
  }

  // Check quoted event title first
  const quoted = clean.match(/["“]([^"”]{3,80})["”]/);
  if (quoted) {
    return quoted[1].trim();
  }

  // Strip leading request boilerplate like "Flyer for a ", "Design a poster for "
  let stripped = clean
    .replace(
      /^(?:create|design|make|generate|build)?\s*(?:a|an)?\s*(?:flyer|poster|banner|ad|graphic|social\s+post)?\s*(?:for)?\s*(?:a|an|the)?\s*/i,
      ''
    )
    .trim();

  // Stop before location/day/time clauses
  stripped = stripped
    .split(
      /\b(?:in\s+[A-Z]|on\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|at\s+\d|,\s*(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))/i
    )[0]
    .replace(/[.,;:-]+$/, '')
    .trim();

  if (stripped.length >= 3 && stripped.length <= 72) {
    return stripped;
  }
  return null;
}

/**
 * Step 1: Pull out exact facts from the brief and lock missing fields as forbidden inventions.
 */
export function extractLockedBriefFacts(prompt: string): LockedBriefFacts {
  const rawStr = String(prompt || '').trim();
  const cutIdx = rawStr.search(/\n\s*(?:===|PRE-FLIGHT|CREATIVE DIRECTION|ROTATED REFERENCE)/i);
  const brief = (cutIdx > 0 ? rawStr.slice(0, cutIdx) : rawStr).trim();

  const dayMatch = brief.match(DAY_OF_WEEK_RE);
  const dateMatch = brief.match(DATE_RE);
  const timeMatch = brief.match(TIME_RE);
  const priceMatch = brief.match(PRICE_RE);
  const phoneMatch = brief.match(PHONE_RE);
  const emailMatch = brief.match(EMAIL_RE);
  const urlMatch = brief.match(URL_RE);
  const venueMatch = brief.match(VENUE_EXPLICIT_RE);
  const speakerMatch = brief.match(SPEAKER_EXPLICIT_RE);
  const orgMatch = brief.match(CHURCH_OR_ORG_NAME_RE);

  const day = dayMatch ? dayMatch[1].charAt(0).toUpperCase() + dayMatch[1].slice(1).toLowerCase() : null;
  const date = dateMatch ? dateMatch[0].trim() : null;
  const time = timeMatch ? timeMatch[0].trim() : null;
  const city = extractCity(brief);
  const eventName = extractEventName(brief);
  const organizationName = orgMatch ? orgMatch[1].trim() : null;
  const venue = venueMatch ? venueMatch[1].trim() : null;
  const guestSpeaker = speakerMatch ? speakerMatch[1].trim() : null;
  const price = priceMatch ? priceMatch[0].trim() : null;
  const phone = phoneMatch && phoneMatch[0].replace(/\D/g, '').length >= 7 ? phoneMatch[0].trim() : null;
  const email = emailMatch ? emailMatch[0].trim() : null;
  const url = urlMatch && !urlMatch[0].includes('@') && !/^\d+\.\d+$/.test(urlMatch[0]) ? urlMatch[0].trim() : null;

  const mustAppearExact: string[] = [];
  for (const val of [
    eventName,
    organizationName,
    day,
    date,
    time,
    city,
    venue,
    guestSpeaker,
    price,
    phone,
    url,
    email,
  ]) {
    if (val && !mustAppearExact.some((x) => x.toLowerCase() === val.toLowerCase())) {
      mustAppearExact.push(val);
    }
  }

  const forbiddenInventions: string[] = [];
  if (!venue) {
    forbiddenInventions.push('venue or street address');
  }
  if (!guestSpeaker) {
    forbiddenInventions.push('guest preacher, pastor, or speaker name');
  }
  if (!organizationName) {
    forbiddenInventions.push('invented church or organization name');
  }
  if (!price) {
    forbiddenInventions.push('ticket price or admission fee');
  }
  if (!phone) {
    forbiddenInventions.push('phone number or WhatsApp contact');
  }
  if (!url && !email) {
    forbiddenInventions.push('website URL or email address');
  }

  return {
    rawBrief: brief,
    eventName,
    day,
    date,
    time,
    city,
    organizationName,
    venue,
    guestSpeaker,
    price,
    phone,
    url,
    email,
    mustAppearExact,
    forbiddenInventions,
  };
}

export function formatFactLockForPrompt(lock: LockedBriefFacts): string {
  const lockedLines: string[] = [];
  if (lock.eventName) {
    lockedLines.push(`- Event / Subject: ${lock.eventName}`);
  }
  if (lock.organizationName) {
    lockedLines.push(`- Organization / Church Name: ${lock.organizationName}`);
  }
  if (lock.day) {
    lockedLines.push(`- Day: ${lock.day}`);
  }
  if (lock.date) {
    lockedLines.push(`- Date: ${lock.date}`);
  }
  if (lock.time) {
    lockedLines.push(`- Time: ${lock.time}`);
  }
  if (lock.city) {
    lockedLines.push(`- City: ${lock.city}`);
  }
  if (lock.venue) {
    lockedLines.push(`- Venue: ${lock.venue}`);
  }
  if (lock.guestSpeaker) {
    lockedLines.push(`- Guest / Speaker: ${lock.guestSpeaker}`);
  }
  if (lock.price) {
    lockedLines.push(`- Price: ${lock.price}`);
  }
  if (lock.phone) {
    lockedLines.push(`- Phone: ${lock.phone}`);
  }
  if (lock.url) {
    lockedLines.push(`- URL: ${lock.url}`);
  }

  const lines = [
    'LOCKED BRIEF FACTS (Step 1 — use ONLY these facts, exact spelling):',
    ...(lockedLines.length > 0 ? lockedLines : [`- Brief: ${lock.rawBrief}`]),
  ];

  if (lock.forbiddenInventions.length > 0) {
    lines.push(
      `DO NOT INVENT (absent from brief): ${lock.forbiddenInventions.join('; ')}. Leave these out completely.`
    );
  }

  return lines.join('\n');
}

function normalizeForMatch(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Step 5 automated code check: verifies locked facts appear verbatim and no
 * unrequested venue, preacher, or phone number was hallucinated.
 */
export function auditTextAgainstFactLock(
  entries: Array<{ id?: string; text: string }>,
  lock: LockedBriefFacts
): FactLockAuditResult {
  const combinedNorm = normalizeForMatch(entries.map((e) => e.text).join(' '));
  const combinedCompact = combinedNorm.replace(/\s+/g, '');

  const missingFacts: string[] = [];
  // Require concrete factual anchors (day, date, time, city, org, venue, speaker, price, phone, url)
  const strictRequired = [
    lock.day,
    lock.date,
    lock.time,
    lock.city,
    lock.organizationName,
    lock.venue,
    lock.guestSpeaker,
    lock.price,
    lock.phone,
    lock.url,
  ].filter((v): v is string => Boolean(v));

  for (const fact of strictRequired) {
    const fNorm = normalizeForMatch(fact);
    const fCompact = fNorm.replace(/\s+/g, '');
    if (!combinedNorm.includes(fNorm) && !combinedCompact.includes(fCompact)) {
      missingFacts.push(fact);
    }
  }

  const inventedViolations: Array<{ kind: string; matchedText: string; layerId?: string }> = [];
  for (const entry of entries) {
    const txt = String(entry.text || '');
    if (!lock.guestSpeaker) {
      const m = txt.match(INVENTED_SPEAKER_RE);
      if (m) {
        inventedViolations.push({ kind: 'invented_guest_speaker', matchedText: m[0], layerId: entry.id });
      }
    }
    if (!lock.venue) {
      const m = txt.match(INVENTED_VENUE_RE);
      if (m) {
        inventedViolations.push({ kind: 'invented_venue', matchedText: m[0], layerId: entry.id });
      }
    }
    if (!lock.phone) {
      const m = txt.match(INVENTED_PHONE_RE);
      if (m) {
        inventedViolations.push({ kind: 'invented_phone', matchedText: m[0], layerId: entry.id });
      }
    }
  }

  const passed = missingFacts.length === 0 && inventedViolations.length === 0;
  const summary = passed
    ? `Fact lock verified (${strictRequired.length} locked facts present, 0 invented fields).`
    : `Fact lock failed: ${missingFacts.length} missing (${missingFacts.join(', ') || 'none'}), ${inventedViolations.length} invented (${inventedViolations.map((v) => `${v.kind}:${v.matchedText}`).join(', ') || 'none'}).`;

  return { passed, missingFacts, inventedViolations, summary };
}

export function auditLayersAgainstFactLock(layers: Layer[], lock: LockedBriefFacts): FactLockAuditResult {
  const textEntries = layers
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false && Boolean((l as TextLayer).text))
    .map((l) => ({ id: l.id, text: l.text }));
  return auditTextAgainstFactLock(textEntries, lock);
}
