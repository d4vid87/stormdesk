import { checkSetupFixture } from './setup-fixture.mjs';

const seed = `<meta http-equiv="Content-Security-Policy" content="connect-src 'self'; frame-src 'self'; img-src 'self' data: blob:">
<script>window.fetch = async () => new Response('{}', {status:503});</script>`;
await checkSetupFixture('first-run', seed, 'first-run');
console.log('First run passed clipboard fallback, token retry, station choice, replacement with a town and Station view at both sizes.');
