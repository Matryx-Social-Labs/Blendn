/**
 * Your own card as a room reads it (`GET /me/preview`, admin #998, SCRUM-1076), for "See as others do" on Me. The server builds
 * both cards with the code that answers a room member, and both go through the rule somebody else's page draws by
 * (`withheldUnlessVisible`), so the preview shows what a person in the room would see and nothing is filled in on the phone.
 */
import { interestNames } from './meProfile'
import { withheldUnlessVisible } from './profileIdentity'

export interface PreviewCard {
  name: string
  age?: number
  /** Your main photo, or none. */
  photos: string[]
  bio?: string
  interests: string[]
  occupation?: string
  /** The server's word on whether this side is shown who you are. */
  identityVisible: boolean
}

export interface MePreview {
  /** Your card before you show who you are, under the name you carried in the room joined last. Null before a first room. */
  anonymous: PreviewCard | null
  named: PreviewCard
}

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const ageOf = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined)

function cardFrom(raw: Record<string, unknown>, name: string): PreviewCard {
  const photo = text(Array.isArray(raw.photos) ? raw.photos[0] : null) ?? text(raw.image)
  return withheldUnlessVisible({
    name,
    age: ageOf(raw.age),
    photos: photo ? [photo] : [],
    bio: text(raw.bio) ?? undefined,
    interests: interestNames(raw.interests),
    occupation: text(raw.occupation) ?? undefined,
    identityVisible: raw.identityVisible === true,
  })
}

/** The preview out of the answer; null when it is not one (a failure, never an empty card). */
export function mePreviewFrom(data: unknown): MePreview | null {
  const raw = data as { pseudonym?: unknown; anonymous?: Record<string, unknown>; named?: Record<string, unknown> } | null | undefined
  const named = raw?.named
  const name = text(named?.name)
  if (!raw || !named || !name || !raw.anonymous) return null
  // `pseudonym`, never the anonymous card's `name`: that is the flat "Attendee" before a first room.
  const pseudonym = text(raw.pseudonym)
  return { anonymous: pseudonym ? cardFrom({ ...raw.anonymous, identityVisible: false }, pseudonym) : null, named: cardFrom(named, name) }
}
