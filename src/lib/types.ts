export type Person = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  // Birth surname ("omaa sukua") when it differs from lastName, typically
  // after marriage.
  maidenName?: string;
  birthDate?: string;
  deathDate?: string;
  birthPlaceId?: string;
  occupation?: string;
  bio?: string;
  fatherId?: string;
  motherId?: string;
  spouseIds?: string[];
  childrenIds?: string[];
  photoIds?: string[];
  geniUrl?: string;
  familyBranchId?: string;
  // 128-dim face embeddings from face-api.js. Multiple per person to cover
  // ages / lighting. Used to suggest matches on new uploads.
  faceDescriptors?: number[][];
  // Photo whose face box for this person is shown as the portrait.
  portraitPhotoId?: string;
};

// Normalized bounding box (0..1) so it survives resizing.
export type FaceBox = {
  x: number;
  y: number;
  w: number;
  h: number;
  // Assigned person, once a human has confirmed the match.
  personId?: string;
  // Model's top guess before confirmation.
  suggestedPersonId?: string;
  confidence?: number;
  // Raw embedding — kept so we can add it to the Person's descriptor set
  // once confirmed.
  descriptor?: number[];
};

export type Photo = {
  id: string;
  title: string;
  description?: string;
  year?: number;
  imageUrl?: string;
  // Set when imageUrl is an AI-enhanced copy; points at the untouched original.
  originalImageUrl?: string;
  originalFilename?: string;
  uploadedAt?: string;
  placeId?: string;
  personIds?: string[];
  tags?: string[];
  faces?: FaceBox[];
  // Set when the photo has been through the face tagger and saved, even if no
  // faces were marked.
  facesReviewed?: boolean;
  // Set by hand for pictures without people (landscape, building). Such photos
  // are not listed under "Tuntemattomia henkilöitä".
  noPeople?: boolean;
  // "document": a family sheet, letter or clipping. Shown on the History page
  // instead of the photo gallery. Absent for ordinary photos.
  // "obituary": a death notice (kuolinilmoitus). Treated like a document, but
  // listed in its own section on the History page.
  kind?: "document" | "obituary";
  // A page of a multi-page document: pages with the same series name belong
  // together and are shown as one item, in page order.
  series?: string;
  page?: number;
  // Collection ("kansio") a document belongs to, e.g. "Perhekuntalehdet". The
  // History page lists documents under their folder. All pages of a series
  // share one folder.
  folder?: string;
  // Perceptual hash of the picture (see lib/phash.ts), used to warn about
  // duplicates. Photos from before this existed get one from the duplicates page.
  hash?: string;
  // Photos the admin has confirmed are not duplicates of this one.
  notDuplicateOf?: string[];
};

export type Place = {
  id: string;
  name: string;
  municipality?: string;
  lat?: number;
  lng?: number;
  description?: string;
  photoIds?: string[];
  personIds?: string[];
  coverPhotoId?: string;
};

export type Story = {
  id: string;
  title: string;
  slug: string;
  summary?: string;
  content: string;
  yearFrom?: number;
  yearTo?: number;
  relatedPersons?: string[];
  relatedPlaces?: string[];
  coverPhotoId?: string;
};

export type FamilyBranch = {
  id: string;
  name: string;
  description?: string;
  rootPersonId?: string;
};

export type SiteSettings = {
  // Photo shown as the home page hero image.
  heroPhotoId?: string;
  // Edited page texts that differ from the built-in ones (see siteTexts.ts).
  texts?: Record<string, string>;
  // Edited help page (markdown); the built-in one is used when absent.
  help?: string;
};

// A visitor's proposal (correction, addition, memory) waiting in the admin inbox.
export type Suggestion = {
  id: string;
  createdAt: string;
  targetType: "person" | "photo" | "place" | "story" | "general";
  targetId?: string;
  targetLabel?: string;
  message: string;
  name?: string;
  // Optional: a proposal for who is in one face box of a photo. `personId` is
  // set when the visitor picked a known person, otherwise `name` holds free
  // text. The admin can accept the former with one click.
  face?: { x: number; y: number; w: number; h: number; personId?: string; name?: string };
  status: "new" | "done";
};
