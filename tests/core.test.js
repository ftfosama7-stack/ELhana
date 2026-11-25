import test from 'node:test';
import assert from 'node:assert/strict';
import { mapVehicleRow } from '../src/lib/vehicles.js';

test('vehicle mapping preserves source fields and normalized website fields', () => {
  const mapped = mapVehicleRow({
    id: '00000000-0000-4000-8000-000000000001',
    slug: 'toyota-corolla-2022',
    brand: 'Toyota',
    brand_ar: 'تويوتا',
    brand_en: 'Toyota',
    model: 'Corolla',
    model_ar: 'كورولا',
    model_en: 'Corolla',
    year: 2022,
    price_egp: '725000.00',
    mileage_km: '34000',
    status: 'available',
    color_ar: 'أبيض',
    color_en: 'White',
    vehicle_images: [],
    specifications: { drivetrain: 'FWD' },
    features_ar: ['كاميرا خلفية'],
  });
  assert.equal(mapped.price, 725000);
  assert.equal(mapped.mileage_km, 34000);
  assert.equal(mapped.brand, 'Toyota');
  assert.equal(mapped.model_ar, 'كورولا');
  assert.equal(mapped.color_en, 'White');
  assert.deepEqual(mapped.images, []);
  assert.deepEqual(mapped.specifications, { drivetrain: 'FWD' });
  assert.deepEqual(mapped.features_ar, ['كاميرا خلفية']);
});

test('vehicle mapping handles null numeric fields and incomplete optional arrays safely', () => {
  const mapped = mapVehicleRow({
    brand: 'Brand', model: 'Model', price_egp: null, mileage_km: null,
    vehicle_images: null, features_ar: null, specifications: null,
  });
  assert.equal(mapped.price, null);
  assert.equal(mapped.mileage_km, null);
  assert.deepEqual(mapped.images, []);
  assert.deepEqual(mapped.features_ar, []);
  assert.deepEqual(mapped.specifications, {});
});

test('local build environment is required for Supabase network tests, not unit tests', () => {
  assert.equal(typeof mapVehicleRow, 'function');
  assert.equal(process.env.VITE_SUPABASE_URL || '', '');
});
