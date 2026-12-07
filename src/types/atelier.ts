export type ServiceMode = 'online-home' | 'offline-centre';

export type LanguageCode = 'en' | 'hi' | 'ur' | 'ar';

export type AudienceGender = 'men' | 'women' | 'kids';

export interface LocationCoords {
  lat: number;
  lng: number;
}

export type FabricCategory =
  | 'shirt'
  | 'pant'
  | 'coat-blazer'
  | 'suit-safari'
  | 'sherwani-kurta'
  | 'womenswear';

export interface FabricItem {
  id: string;
  sampleCode: string;
  name: string;
  mill: string;
  category: FabricCategory;
  composition: string;
  weightGsm: number;
  widthInches: number;
  weave: string;
  colorName: string;
  swatchHex: string;
  secondaryHex?: string;
  pattern: 'solid' | 'herringbone' | 'pinstripe' | 'glen-check' | 'twill' | 'silk-drape';
  unitLabel: 'meter sample' | '3.5m suit length sample' | 'swatch card';
  recommendedFor: string[];
  imageUrl?: string;
  description: string;
}

export interface ClothCategoryOption {
  id: string;
  name: string;
  simpleTagline: string;
  suitableFor: string[];
  feelsLike: string;
  swatchHex: string;
  secondaryHex?: string;
  pattern: 'solid' | 'herringbone' | 'pinstripe' | 'glen-check' | 'twill' | 'silk-drape';
}

export interface StyleCategoryShowcase {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  audience: string;
  fabricsIncluded: string[];
  stylesIncluded: string[];
  targetGender: AudienceGender;
  targetGarmentId: string;
  kidsGarmentId?: string;
}

export interface StyleVisualGuide {
  id: string;
  title: string;
  simpleSummary: string;
  imageUrl: string;
  relatedGarments: string[];
  items: { name: string; plainMeaning: string }[];
}

export interface GarmentFabricGuideItem {
  garment: string;
  fabrics: string[];
  notes: string;
}

export interface StyleOptionGroup {
  id: string;
  label: string;
  choices: string[];
}

export interface MeasurementFieldDef {
  key: string;
  label: string;
  hint: string;
  defaultInches: number;
}

export interface GarmentTemplate {
  id: string;
  name: string;
  gender: AudienceGender;
  categoryLabel: string;
  imageUrl?: string;
  swatchHex?: string;
  secondaryHex?: string;
  pattern?: FabricItem['pattern'];
  requiredMeters: number;
  estimatedDays: number;
  description: string;
  styleGroups: StyleOptionGroup[];
  measurementKeys: string[];
}

export interface MeasurementProfile {
  id: string;
  clientName: string;
  phone: string;
  gender: AudienceGender;
  unit: 'in' | 'cm';
  source: 'in-house' | 'centre' | 'self';
  fitPreference: 'Slim' | 'Tailored Classic' | 'Relaxed Drape';
  measurements: Record<string, number>;
  notes: string;
  updatedAt: string;
}

export interface EmailDeliveryStatus {
  sent: boolean;
  recipient: string;
  note: string;
}

export interface AppointmentBooking {
  id: string;
  bookingRef: string;
  mode: ServiceMode;
  clientName: string;
  phone: string;
  email: string;
  address?: string;
  locationCoords?: LocationCoords;
  centreBranch?: string;
  preferredDate: string;
  timeSlot: string;
  gender: AudienceGender;
  tailorPreference: 'master-cutter' | 'female-specialist' | 'any';
  garmentsInterested: string[];
  notes: string;
  status: 'Scheduled' | 'Measured' | 'Completed' | 'Cancelled';
  recipientEmail?: string;
  emailDelivery?: EmailDeliveryStatus;
  createdAt: string;
}

export interface ClothCartItem {
  id: string;
  kind: 'cloth';
  fabricId: string;
  sampleCode: string;
  fabricName: string;
  mill: string;
  unitLabel: 'meter sample' | '3.5m suit length sample' | 'swatch card';
  quantity: number;
  swatchHex: string;
}

export interface CustomStyleDetail {
  category: string;
  value: string;
}

export interface TailoringCartItem {
  id: string;
  kind: 'tailoring';
  garmentId: string;
  garmentName: string;
  gender: AudienceGender;
  fabricSource: 'vault' | 'client-own';
  fabricId?: string;
  clothCategoryName?: string;
  fabricName: string;
  fabricMeters: number;
  styleSelections: Record<string, string>;
  customStyleDetails?: CustomStyleDetail[];
  sketchDataUrl?: string;
  referencePhotoDataUrl?: string;
  referencePhotoName?: string;
  monogram?: string;
  tailoringNotes?: string;
  measurementMethod: 'online-in-house' | 'offline-centre' | 'saved-profile' | 'custom-entered';
  measurementProfileId?: string;
  measurementProfileName?: string;
  customMeasurements?: Record<string, number>;
  measurementUnit?: 'in' | 'cm';
  visitAddress?: string;
  locationCoords?: LocationCoords;
  visitDate?: string;
  visitSlot?: string;
  tailorPreference?: 'master-cutter' | 'female-specialist' | 'any';
  centreBranch?: string;
}

export type CartItem = ClothCartItem | TailoringCartItem;

export type OrderStatus =
  | 'Confirmed'
  | 'In-House Measurement Scheduled'
  | 'Centre Measurement Logged'
  | 'Cutting & Stitching'
  | 'Final Fitting'
  | 'Ready'
  | 'Delivered';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  mode: ServiceMode;
  clientName: string;
  phone: string;
  email: string;
  address: string;
  locationCoords?: LocationCoords;
  centreBranch?: string;
  paymentMethod: 'Confirm at Centre' | 'Confirm on Call / Email' | 'Cash on Delivery';
  items: CartItem[];
  subtotal: number;
  fittingFee: number;
  total: number;
  status: OrderStatus;
  recipientEmail?: string;
  emailDelivery?: EmailDeliveryStatus;
  createdAt: string;
}

export interface OwnerAuthStatus {
  ownerEmail: string;
  authenticated: boolean;
  needsSetup: boolean;
  usingEnvPasscode: boolean;
  lastLoginAt?: string;
  updatedAt?: string;
}

export interface AtelierStatePayload {
  profiles: MeasurementProfile[];
  appointments: AppointmentBooking[];
  orders: OrderRecord[];
  revision?: string;
  authenticated?: boolean;
  counts?: {
    profiles: number;
    appointments: number;
    orders: number;
  };
}

export type AssistantClientAction =
  | { type: 'set_language'; lang: LanguageCode }
  | { type: 'set_service_mode'; mode: ServiceMode }
  | { type: 'navigate'; target: 'cloth-vault' | 'tailoring-studio' | 'appointments-desk' | 'bag' }
  | { type: 'add_cloth'; fabricId: string; quantity: number }
  | {
      type: 'customize_garment';
      gender: AudienceGender;
      garmentId: string;
      fabricId?: string;
      ownFabricNote?: string;
      styleSelections?: Record<string, string>;
      customStyleDetails?: CustomStyleDetail[];
      monogram?: string;
      tailoringNotes?: string;
      addToBag?: boolean;
    };
