import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSignupPayload, PATTERNS } from '../src/utils/validators.js';

test('accepts valid signup payload', () => {
  const result = validateSignupPayload({
    fullName: 'Aarav Sharma',
    mobile: '+919876543210',
    email: 'aarav.sharma@gmail.com',
    password: 'StrongPassword1',
    confirmPassword: 'StrongPassword1',
  });
  assert.equal(result.isValid, true);
  assert.deepEqual(result.errors, {});
});

test('rejects non-alphabetic full name', () => {
  const result = validateSignupPayload({
    fullName: 'Aarav123',
    mobile: '+919876543210',
    email: 'aarav@gmail.com',
    password: 'StrongPassword1',
    confirmPassword: 'StrongPassword1',
  });
  assert.equal(result.isValid, false);
  assert.ok(result.errors.fullName);
});

test('rejects mobile without +91 prefix or wrong digit count', () => {
  assert.equal(PATTERNS.MOBILE_IN.test('9876543210'), false);
  assert.equal(PATTERNS.MOBILE_IN.test('+915876543210'), false);
  assert.equal(PATTERNS.MOBILE_IN.test('+91987654321'), false);
  assert.equal(PATTERNS.MOBILE_IN.test('+919876543210'), true);
});

test('rejects non-gmail addresses', () => {
  assert.equal(PATTERNS.GMAIL_EMAIL.test('user@yahoo.com'), false);
  assert.equal(PATTERNS.GMAIL_EMAIL.test('user@gmail.co.in'), false);
  assert.equal(PATTERNS.GMAIL_EMAIL.test('user.name+1@gmail.com'), true);
});

test('rejects mismatched or short passwords', () => {
  const result = validateSignupPayload({
    fullName: 'Priya Nair',
    mobile: '+919123456789',
    email: 'priya.nair@gmail.com',
    password: 'short',
    confirmPassword: 'different',
  });
  assert.equal(result.isValid, false);
  assert.ok(result.errors.password);
  assert.ok(result.errors.confirmPassword);
});
