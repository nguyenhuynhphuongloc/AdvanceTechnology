const assert = require('node:assert/strict');
const base = process.env.SMOKE_FRONTEND_URL || 'http://localhost:3019';
const { SMOKE_ADMIN_EMAIL, SMOKE_ADMIN_PASSWORD, SMOKE_SELLER_EMAIL, SMOKE_SELLER_PASSWORD } = process.env;
if (process.env.SMOKE_CATALOG_ONLY !== '1') assert.ok(SMOKE_ADMIN_EMAIL && SMOKE_ADMIN_PASSWORD && SMOKE_SELLER_EMAIL && SMOKE_SELLER_PASSWORD, 'Set synthetic SMOKE_* account credentials');
if (process.env.SMOKE_RUN_CHECKOUT === '1') assert.ok(process.env.SMOKE_OTHER_SELLER_EMAIL && process.env.SMOKE_OTHER_SELLER_PASSWORD, 'Set a second synthetic seller for checkout');

async function request(path, { method = 'GET', body, cookie, origin = base } = {}) {
  const response = await fetch(base + path, { method, redirect: 'manual', headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...(method !== 'GET' ? { origin } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await response.text();
  let json = {};
  try { json = JSON.parse(text); } catch { /* redirect or HTML */ }
  const setCookies = response.headers.getSetCookie();
  return { response, json, setCookies, cookie: setCookies.map(value => value.split(';')[0]).join('; ') };
}
async function expect(path, status, options) {
  const result = await request(path, options);
  assert.equal(result.response.status, status, `${path}: ${result.json.message || result.response.status}`);
  console.log(path, status);
  return result;
}
async function main() {
  if (process.env.SMOKE_CATALOG_ONLY === '1') {
    const regions = await expect('/api/commerce/data/store-regions', 200);
    const region = regions.json.regions[0]?.id;
    assert.ok(region, 'Expected a region');
    const offers = await expect(`/api/commerce/data/store-offers?region_id=${encodeURIComponent(region)}&offset=0`, 200);
    const offer = offers.json.offers.find(item => item.product?.handle);
    assert.ok(offer, 'Expected an offer with product handle');
    const params = new URLSearchParams({ region_id: region, handle: offer.product.handle, offset: '0' });
    const product = await expect(`/api/commerce/data/store-product?${params}`, 200);
    assert.equal(product.json.product.handle, offer.product.handle);
    assert.ok(product.json.offers.some(item => item.product_id === product.json.product.id));
    assert.ok(product.json.offers.some(item => typeof item.calculated_price?.calculated_amount === 'number'));
    const page = await expect(`/marketplace/products/${encodeURIComponent(offer.product.handle)}`, 200);
    assert.notEqual(page.response.headers.get('x-middleware-rewrite'), '/marketplace/pending');
    params.set('handle', 'missing-synthetic-product');
    await expect(`/api/commerce/data/store-product?${params}`, 404);
    console.log('Commerce catalog smoke passed');
    return;
  }
  const pending = await expect('/marketplace/shops', 200);
  assert.equal(pending.response.headers.get('x-middleware-rewrite'), '/marketplace/pending');
  await expect('/marketplace/profile', 307);
  await expect('/admin/profile', 307);
  await expect('/seller/profile', 307);
  await expect('/api/commerce/auth/user', 401);
  await expect('/api/commerce/auth/user', 401, { method: 'POST', body: { action: 'login', email: SMOKE_ADMIN_EMAIL, password: 'incorrect-password' } });
  const admin = await expect('/api/commerce/auth/user', 200, { method: 'POST', body: { action: 'login', email: SMOKE_ADMIN_EMAIL, password: SMOKE_ADMIN_PASSWORD } });
  assert.ok(admin.setCookies.some(value => /httponly/i.test(value) && /samesite=lax/i.test(value)));
  await expect('/api/commerce/auth/user', 200, { cookie: admin.cookie });
  await expect('/api/commerce/data/admin-sellers', 200, { cookie: admin.cookie });
  await expect('/api/commerce/data/admin-products', 200, { cookie: admin.cookie });
  for (const path of ['/admin/sellers', '/admin/products', '/admin/product-approvals', '/admin/commissions', '/admin/reviews', '/admin/promotions']) {
    const page = await expect(path, 200, { cookie: admin.cookie });
    assert.notEqual(page.response.headers.get('x-middleware-rewrite'), '/admin/pending');
  }
  const adminPending = await expect('/admin/payments', 200, { cookie: admin.cookie });
  assert.equal(adminPending.response.headers.get('x-middleware-rewrite'), '/admin/pending');
  const seller = await expect('/api/commerce/auth/member', 200, { method: 'POST', body: { action: 'login', email: SMOKE_SELLER_EMAIL, password: SMOKE_SELLER_PASSWORD } });
  const otherSeller = process.env.SMOKE_RUN_CHECKOUT === '1' ? await expect('/api/commerce/auth/member', 200, { method: 'POST', body: { action: 'login', email: process.env.SMOKE_OTHER_SELLER_EMAIL, password: process.env.SMOKE_OTHER_SELLER_PASSWORD } }) : null;
  await expect('/api/commerce/auth/member', 200, { cookie: seller.cookie });
  await expect('/api/commerce/data/vendor-seller', 200, { cookie: seller.cookie });
  await expect('/api/commerce/data/vendor-products', 200, { cookie: seller.cookie });
  for (const path of ['/seller/products', '/seller/inventory', '/seller/reviews', '/seller/promotions']) {
    const page = await expect(path, 200, { cookie: seller.cookie });
    assert.notEqual(page.response.headers.get('x-middleware-rewrite'), '/seller/pending');
  }
  const sellerPending = await expect('/seller/shop', 200, { cookie: seller.cookie });
  assert.equal(sellerPending.response.headers.get('x-middleware-rewrite'), '/seller/pending');
  await expect('/api/commerce/data/vendor-orders', 200, { cookie: seller.cookie });
  await expect('/api/commerce/data/admin-order-groups', 200, { cookie: admin.cookie });
  await expect('/api/commerce/data/vendor-offers', 200, { cookie: seller.cookie });
  await expect('/api/commerce/data/vendor-inventory', 200, { cookie: seller.cookie });
  await expect('/api/commerce/data/admin-commission-rates', 200, { cookie: admin.cookie });
  await expect('/api/commerce/data/admin-product-changes', 200, { cookie: admin.cookie });
  for (const actor of ['admin', 'vendor']) for (const kind of ['reviews', 'promotions']) {
    await expect(`/api/commerce/data/${actor}-${kind}`, 200, { cookie: actor === 'admin' ? admin.cookie : seller.cookie });
  }
  await expect('/api/commerce/data/admin-reviews', 401, { cookie: seller.cookie });
  await expect('/api/commerce/data/admin-products', 401, { cookie: seller.cookie });
  await expect('/api/commerce/vendor/product', 403, { method: 'POST', cookie: seller.cookie, origin: 'http://invalid.example', body: { title: 'Synthetic' } });
  const proposal = await expect('/api/commerce/vendor/product', 200, { method: 'POST', cookie: seller.cookie, body: { title: `Synthetic Proposal ${Date.now()}`, description: 'Synthetic marketplace test', status: 'published' } });
  assert.equal(proposal.json.product.status, 'proposed', 'Seller cannot choose published status');
  const productId = proposal.json.product.id;
  const publicProducts = await expect('/api/commerce/data/store-products', 200);
  assert.ok(!publicProducts.json.products.some(product => product.id === productId), 'Proposed product must not appear in the public list');
  await expect('/api/commerce/admin/product', 401, { method: 'POST', cookie: seller.cookie, body: { productId, action: 'confirm' } });
  await expect('/api/commerce/admin/product', 403, { method: 'POST', cookie: admin.cookie, origin: 'http://invalid.example', body: { productId, action: 'confirm' } });
  const confirmedProduct = await expect('/api/commerce/admin/product', 200, { method: 'POST', cookie: admin.cookie, body: { productId, action: 'confirm' } });
  assert.equal(confirmedProduct.json.product.status, 'published');
  await expect('/api/commerce/auth/member', 403, { method: 'POST', cookie: seller.cookie, body: { action: 'select', sellerId: 'unowned' } });
  const stamp = Date.now();
  const onboarded = await expect('/api/commerce/auth/member', 200, { method: 'POST', body: { action: 'onboard', email: `m39-seller-${stamp}@example.test`, password: 'SyntheticLocal123!', name: 'Synthetic Seller', shopName: `Synthetic Shop ${stamp}`, shopSlug: `m39-${stamp}`, businessName: 'Synthetic Business', address: '1 Example Street', description: '', phone: '' } });
  assert.equal(onboarded.json.memberships[0]?.seller.status, 'pending_approval');
  await expect('/api/commerce/auth/member', 200, { cookie: onboarded.cookie });
  const newSellerId = onboarded.json.memberships[0].seller_id;
  await expect('/api/commerce/admin/seller', 401, { method: 'POST', cookie: onboarded.cookie, body: { action: 'approve', sellerId: newSellerId } });
  await expect('/api/commerce/admin/seller', 403, { method: 'POST', cookie: admin.cookie, origin: 'http://invalid.example', body: { action: 'approve', sellerId: newSellerId } });
  const approved = await expect('/api/commerce/admin/seller', 200, { method: 'POST', cookie: admin.cookie, body: { action: 'approve', sellerId: newSellerId } });
  assert.equal(approved.json.seller.status, 'open');
  const suspended = await expect('/api/commerce/admin/seller', 200, { method: 'POST', cookie: admin.cookie, body: { action: 'suspend', sellerId: newSellerId, reason: 'Synthetic test' } });
  assert.equal(suspended.json.seller.status, 'suspended');
  await expect('/api/commerce/data/vendor-products', 403, { cookie: onboarded.cookie });
  const restored = await expect('/api/commerce/admin/seller', 200, { method: 'POST', cookie: admin.cookie, body: { action: 'unsuspend', sellerId: newSellerId } });
  assert.equal(restored.json.seller.status, 'open');
  await expect('/api/commerce/auth/user', 403, { method: 'DELETE', cookie: admin.cookie, origin: 'http://invalid.example' });
  const email = `m02-${Date.now()}@example.test`, password = 'LocalSynthetic123!';
  const customer = await expect('/api/commerce/auth/customer', 200, { method: 'POST', body: { action: 'register', email, password, name: 'Velin Test' } });
  const current = await expect('/api/commerce/auth/customer', 200, { cookie: customer.cookie });
  assert.equal(current.json.user.email, email);
  const address = { first_name: 'Synthetic', last_name: 'Customer', address_1: '1 Example Street', city: 'Hanoi', country_code: 'vn', phone: '0000000000' };
  await expect('/api/commerce/customer/addresses', 403, { method: 'POST', cookie: customer.cookie, origin: 'http://invalid.example', body: { action: 'create', address } });
  await expect('/api/commerce/customer/addresses', 200, { method: 'POST', cookie: customer.cookie, body: { action: 'create', address } });
  const addresses = await expect('/api/commerce/customer/addresses', 200, { cookie: customer.cookie });
  const addressId = addresses.json.addresses[0]?.id;
  assert.ok(addressId, 'Expected address');
  await expect('/api/commerce/customer/addresses', 200, { method: 'POST', cookie: customer.cookie, body: { action: 'update', id: addressId, address: { ...address, city: 'Da Nang' } } });
  const otherCustomer = await expect('/api/commerce/auth/customer', 200, { method: 'POST', body: { action: 'register', email: `m39-other-bff-${Date.now()}@example.test`, password, name: 'Synthetic Other' } });
  await expect('/api/commerce/customer/addresses', 404, { method: 'POST', cookie: otherCustomer.cookie, body: { action: 'delete', id: addressId } });
  await expect('/api/commerce/customer/addresses', 200, { method: 'POST', cookie: customer.cookie, body: { action: 'delete', id: addressId } });
  await expect('/api/commerce/data/customer-orders', 200, { cookie: customer.cookie });
  await expect('/api/commerce/data/customer-orders', 401, { cookie: seller.cookie });
  await expect('/api/commerce/data/store-products', 200);
  const regions = await expect('/api/commerce/data/store-regions', 200);
  assert.ok(regions.json.regions.length > 0, 'Expected a synthetic region');
  const offers = await expect(`/api/commerce/data/store-offers?region_id=${encodeURIComponent(regions.json.regions[0].id)}&offset=0`, 200);
  assert.ok(offers.json.offers.length > 0, 'Expected real seller offers');
  assert.ok(offers.json.offers.some(offer => typeof offer.calculated_price?.calculated_amount === 'number'), 'Expected a calculated region price');
  await expect('/api/commerce/data/store-offers?region_id=invalid&offset=-1', 400);
  await expect('/api/commerce/customer/cart', 403, { method: 'POST', cookie: customer.cookie, origin: 'http://invalid.example', body: { action: 'create', regionId: regions.json.regions[0].id } });
  const createdCart = await expect('/api/commerce/customer/cart', 200, { method: 'POST', cookie: customer.cookie, body: { action: 'create', regionId: regions.json.regions[0].id } });
  const cartCookie = createdCart.cookie;
  const sessionCookie = customer.cookie.split('; ').filter(value => !value.startsWith('velin_commerce_cart=')).join('; ');
  const ownCartCookie = `${sessionCookie}; ${cartCookie}`;
  const firstOffer = offers.json.offers.find(offer => offer.in_stock && (!otherSeller || offer.seller_id === seller.json.selectedSeller));
  const secondOffer = offers.json.offers.find(offer => offer.in_stock && offer.seller_id !== firstOffer?.seller_id && offer.variant_id !== firstOffer?.variant_id && (!otherSeller || offer.seller_id === otherSeller.json.selectedSeller));
  assert.ok(firstOffer && secondOffer, 'Expected two distinct seller offers');
  await expect('/api/commerce/customer/cart', 200, { method: 'POST', cookie: ownCartCookie, body: { action: 'add', offerId: firstOffer.id, quantity: 1 } });
  const added = await expect('/api/commerce/customer/cart', 200, { method: 'POST', cookie: ownCartCookie, body: { action: 'add', offerId: secondOffer.id, quantity: 1 } });
  assert.equal(added.json.cart.items.length, 2);
  await expect('/api/commerce/customer/cart', 409, { method: 'POST', cookie: ownCartCookie, body: { action: 'reset' } });
  const groupedCart = await expect('/api/commerce/customer/cart', 200, { cookie: ownCartCookie });
  assert.equal(new Set(Object.values(groupedCart.json.sellers).map(seller => seller.id)).size, 2, 'Expected two distinct seller groups');
  assert.ok(groupedCart.json.cart.items.every(item => typeof item.total === 'number'), 'Expected Commerce-calculated line totals');
  const line = added.json.cart.items.find(item => item.metadata?.offer_id === firstOffer.id)?.id;
  assert.ok(line, 'Expected first offer in cart');
  const updated = await expect('/api/commerce/customer/cart', 200, { method: 'POST', cookie: ownCartCookie, body: { action: 'update', lineId: line, quantity: 2 } });
  assert.equal(updated.json.cart.items.find(item => item.id === line).quantity, 2);
  const otherSession = otherCustomer.cookie.split('; ').filter(value => !value.startsWith('velin_commerce_cart=')).join('; ');
  await expect('/api/commerce/customer/cart', 404, { cookie: `${otherSession}; ${cartCookie}` });
  await expect('/api/commerce/customer/cart', 200, { method: 'POST', cookie: ownCartCookie, body: { action: 'remove', lineId: line } });
  if (process.env.SMOKE_RUN_CHECKOUT === '1') {
    await expect('/api/commerce/customer/cart', 200, { method: 'POST', cookie: ownCartCookie, body: { action: 'add', offerId: firstOffer.id, quantity: 1 } });
    await expect('/api/commerce/customer/addresses', 200, { method: 'POST', cookie: customer.cookie, body: { action: 'create', address: { ...address, city: 'Berlin', postal_code: '10115', country_code: 'de' } } });
    const checkoutAddresses = await expect('/api/commerce/customer/addresses', 200, { cookie: customer.cookie });
    const checkoutAddress = checkoutAddresses.json.addresses.find(item => item.country_code === 'de');
    assert.ok(checkoutAddress, 'Expected German synthetic address');
    await expect('/api/commerce/customer/checkout', 403, { method: 'POST', origin: 'http://invalid.example', cookie: ownCartCookie, body: { action: 'address', addressId: checkoutAddress.id } });
    await expect('/api/commerce/customer/checkout', 404, { method: 'POST', cookie: `${otherSession}; ${cartCookie}`, body: { action: 'address', addressId: checkoutAddress.id } });
    await expect('/api/commerce/customer/checkout', 200, { method: 'POST', cookie: ownCartCookie, body: { action: 'address', addressId: checkoutAddress.id } });
    const checkout = await expect('/api/commerce/customer/checkout', 200, { cookie: ownCartCookie });
    assert.equal(checkout.json.manualEnabled, true, 'Enable only local manual checkout for this test');
    const groups = checkout.json.shipping;
    assert.equal(Object.keys(groups).length, 2, 'Expected shipping options for two sellers');
    const selections = Object.fromEntries(Object.entries(groups).map(([sellerId, options]) => [sellerId, options[0]?.id]));
    await expect('/api/commerce/customer/checkout', 400, { method: 'POST', cookie: ownCartCookie, body: { action: 'shipping', selections: {} } });
    await expect('/api/commerce/customer/checkout', 200, { method: 'POST', cookie: ownCartCookie, body: { action: 'shipping', selections } });
    const completed = await expect('/api/commerce/customer/checkout', 200, { method: 'POST', cookie: ownCartCookie, body: { action: 'complete' } });
    assert.equal(completed.json.order_group.seller_count, 2);
    assert.ok(completed.setCookies.some(value => /velin_commerce_cart=/.test(value) && /max-age=0/i.test(value)));
    const repeated = await expect('/api/commerce/customer/checkout', 200, { method: 'POST', cookie: ownCartCookie, body: { action: 'complete' } });
    assert.equal(repeated.json.order_group.id, completed.json.order_group.id, 'Repeated checkout must return the same order group');
    const history = await expect('/api/commerce/data/customer-orders', 200, { cookie: customer.cookie });
    assert.ok(history.json.orders.length >= 2, 'Expected seller orders in customer history');
    if (otherSeller) {
      const orderIds = new Set(history.json.orders.map(order => order.id));
      const firstOrders = await expect('/api/commerce/data/vendor-orders', 200, { cookie: seller.cookie });
      const secondOrders = await expect('/api/commerce/data/vendor-orders', 200, { cookie: otherSeller.cookie });
      const firstOrder = firstOrders.json.orders.find(order => orderIds.has(order.id));
      const secondOrder = secondOrders.json.orders.find(order => orderIds.has(order.id));
      assert.ok(firstOrder && secondOrder && firstOrder.id !== secondOrder.id, 'Expected one order per seller');
      const firstLocations = await expect('/api/commerce/data/vendor-locations', 200, { cookie: seller.cookie });
      const secondLocations = await expect('/api/commerce/data/vendor-locations', 200, { cookie: otherSeller.cookie });
      const firstLocation = firstLocations.json.stock_locations[0]?.id;
      const secondLocation = secondLocations.json.stock_locations[0]?.id;
      assert.ok(firstLocation && secondLocation, 'Expected seller stock locations');
      await expect('/api/commerce/vendor/fulfillment', 403, { method: 'POST', cookie: seller.cookie, origin: 'http://invalid.example', body: { orderId: firstOrder.id, locationId: firstLocation } });
      await expect('/api/commerce/vendor/fulfillment', 404, { method: 'POST', cookie: seller.cookie, body: { orderId: secondOrder.id, locationId: firstLocation } });
      await expect('/api/commerce/vendor/fulfillment', 403, { method: 'POST', cookie: seller.cookie, body: { orderId: firstOrder.id, locationId: secondLocation } });
      await expect('/api/commerce/vendor/fulfillment', 200, { method: 'POST', cookie: seller.cookie, body: { orderId: firstOrder.id, locationId: firstLocation } });
      await expect('/api/commerce/vendor/fulfillment', 409, { method: 'POST', cookie: seller.cookie, body: { orderId: firstOrder.id, locationId: firstLocation } });
      await expect('/api/commerce/vendor/fulfillment', 200, { method: 'POST', cookie: otherSeller.cookie, body: { orderId: secondOrder.id, locationId: secondLocation } });
    }
  }
  await expect('/api/commerce/data/admin-products', 401, { cookie: customer.cookie });
  await expect('/api/commerce/data/vendor-products', 401, { cookie: customer.cookie });
  for (const actor of ['customer', 'member', 'user']) {
    const result = await expect(`/api/commerce/auth/${actor}`, 200, { method: 'DELETE', cookie: ({ customer, member: seller, user: admin })[actor].cookie });
    assert.ok(result.setCookies.some(value => /max-age=0/i.test(value)), 'logout must clear the cookie');
  }
  await expect('/api/commerce/auth/customer', 401, { cookie: 'velin_commerce_customer=invalid' });
  const expired = `e30.${Buffer.from(JSON.stringify({ exp: 1 })).toString('base64url')}.invalid`;
  await expect('/api/commerce/auth/customer', 401, { cookie: `velin_commerce_customer=${expired}` });
  const login = await expect('/api/commerce/auth/customer', 200, { method: 'POST', body: { action: 'login', email, password } });
  assert.equal(login.json.user.email, email);
  console.log('Commerce BFF smoke passed');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
