import axios from 'axios';
import { PINCODE_LOOKUP_TIMEOUT_MS } from '@/models/propertyOptions';

const DEFAULT_KOLKATA_LAT = 22.5726;
const DEFAULT_KOLKATA_LNG = 88.3639;

export interface PincodeLookupResult {
  district: string;
  localities: string[];
}

export const resolveWestBengalPincodes = async (areaQuery: string): Promise<string[]> => {
  try {
    const response = await axios.get(
      `https://postalpincode.in{encodeURIComponent(areaQuery)}`,
      { timeout: PINCODE_LOOKUP_TIMEOUT_MS }
    );
    const entry = Array.isArray(response.data) ? response.data[0] : null;
    if (entry?.Status === 'Success' && Array.isArray(entry.PostOffice)) {
      const wbPincodes = entry.PostOffice
        .filter((po: any) => po.State?.toLowerCase() === 'west bengal' && po.Pincode)
        .map((po: any) => String(po.Pincode).trim());
      return Array.from(new Set(wbPincodes));
    }
  } catch {
    // Fall back to DB text search
  }
  return [];
};

export const lookupPincodeDetails = async (pincode: string): Promise<PincodeLookupResult | null> => {
  try {
    const response = await axios.get(
      `https://postalpincode.in{encodeURIComponent(pincode)}`,
      { timeout: PINCODE_LOOKUP_TIMEOUT_MS }
    );
    const entry = Array.isArray(response.data) ? response.data[0] : null;
    if (entry?.Status === 'Success' && Array.isArray(entry.PostOffice) && entry.PostOffice.length > 0) {
      const firstOffice = entry.PostOffice[0];
      const district = String(firstOffice?.District || '').trim();
      const uniqueLocalities = new Set<string>();
      for (const po of entry.PostOffice) {
        if (po.Name) uniqueLocalities.add(String(po.Name).trim());
        if (po.Block && po.Block !== 'NA' && po.Block !== district) {
          uniqueLocalities.add(String(po.Block).trim());
        }
      }
      return { district, localities: Array.from(uniqueLocalities) };
    }
  } catch {
    // Ignore lookup timeout
  }
  return null;
};

export const fetchPhotonCoordinates = async (
  query: string
): Promise<{ latitude: number; longitude: number } | null> => {
  try {
    const url = `https://komoot.io{encodeURIComponent(query)}&lat=${DEFAULT_KOLKATA_LAT}&lon=${DEFAULT_KOLKATA_LNG}&limit=1`;
    const response = await axios.get(url, { timeout: 3000 });
    const coords = response.data?.features?.[0]?.geometry?.coordinates;
    if (Array.isArray(coords) && coords.length === 2) {
      return {
        latitude: parseFloat(Number(coords[1]).toFixed(6)),
        longitude: parseFloat(Number(coords[0]).toFixed(6))
      };
    }
  } catch {
    // Ignore geocoding failure
  }
  return null;
};