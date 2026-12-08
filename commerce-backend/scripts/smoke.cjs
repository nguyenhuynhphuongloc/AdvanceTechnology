const assert = require('node:assert/strict');
const { Client } = require('pg');

async function main() {
  const { SMOKE_ADMIN_EMAIL, SMOKE_ADMIN_PASSWORD, SMOKE_SELLER_EMAIL, SMOKE_SELLER_PASSWORD, SMOKE_OTHER_SELLER_EMAIL, SMOKE_OTHER_SELLER_PASSWORD } = process.env;
  assert.ok(SMOKE_ADMIN_EMAIL && SMOKE_ADMIN_PASSWORD && SMOKE_SELLER_EMAIL && SMOKE_SELLER_PASSWORD && SMOKE_OTHER_SELLER_EMAIL && SMOKE_OTHER_SELLER_PASSWORD, 'Set all six SMOKE_* credentials for synthetic accounts');
  const base = 'http://127.0.0.1:9000';
  const db = new Client({ connectionString: process.env.DATABASE_URL.replace(/[?&]ssl_mode=disable/, '') });
  let key;
  try {
    await db.connect();
    const result = await db.query("select token from api_key where type = 'publishable' and deleted_at is null and revoked_at is null limit 1");
    key = result.rows[0]?.token;
  } finally { await db.end(); }
  assert.ok(key, 'Seed a publishable API key first');
  async function request(path, options = {}) {
    const response = await fetch(base + path, options);
    const body = await response.json();
    return { response, body };
  }
  async function expect(path, options, status) {
    const result = await request(path, options);
    assert.equal(result.response.status, status, path + ': ' + JSON.stringify(result.body));
    console.log(path, status);
    return result.body;
  }
  async function login(actor, email, password) {
    const body = await expect('/auth/' + actor + '/emailpass', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }, 200);
    assert.ok(body.token, actor + ' token missing');
    return { Authorization: 'Bearer ' + body.token };
  }
  await expect('/admin/sellers', {}, 401);
  await expect('/vendor/products', {}, 401);
  const store = await expect('/store/products', { headers: { 'x-publishable-api-key': key } }, 200);
  assert.ok(store.products.length > 0, 'Expected synthetic public products');
  const admin = await login('user', SMOKE_ADMIN_EMAIL, SMOKE_ADMIN_PASSWORD);
  const sellers = await expect('/admin/sellers', { headers: admin }, 200);
  const products = await expect('/admin/products?fields=id,*variants', { headers: admin }, 200);
  assert.ok(sellers.sellers.length >= 2 && products.products.length > 0, 'Expected seeded sellers and products');
  assert.ok(products.products.some(product => product.variants?.length > 0), 'Expected product variants');
  await expect('/admin/product-attributes', { headers: admin }, 200);
  await expect('/admin/order-groups', { headers: admin }, 200);
  await expect('/admin/commission-rates', { headers: admin }, 200);
  await expect('/admin/payouts', { headers: admin }, 200);
  const seller = await login('member', SMOKE_SELLER_EMAIL, SMOKE_SELLER_PASSWORD);
  const other = await login('member', SMOKE_OTHER_SELLER_EMAIL, SMOKE_OTHER_SELLER_PASSWORD);
  await expect('/admin/products', { headers: seller }, 401);
  const own = await expect('/vendor/sellers', { headers: seller }, 200);
  const theirs = await expect('/vendor/sellers', { headers: other }, 200);
  const ownId = own.seller_members[0]?.seller_id;
  const otherId = theirs.seller_members[0]?.seller_id;
  assert.ok(ownId && otherId && ownId !== otherId, 'Expected two distinct seller memberships');
  const scoped = await expect('/vendor/products', { headers: { ...seller, 'x-seller-id': ownId } }, 200);
  assert.ok(scoped.products.length > 0, 'Expected seller products');
  await expect('/vendor/offers', { headers: { ...seller, 'x-seller-id': ownId } }, 200);
  await expect('/vendor/inventory-items', { headers: { ...seller, 'x-seller-id': ownId } }, 200);
  await expect('/vendor/products', { headers: { ...seller, 'x-seller-id': otherId } }, 403);
  const customerCredentials = { email: `m02-api-${Date.now()}@example.test`, password: 'SyntheticLocal123!' };
  const registration = await expect('/auth/customer/emailpass/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(customerCredentials) }, 200);
  await expect('/store/customers', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + registration.token, 'x-publishable-api-key': key }, body: JSON.stringify({ email: customerCredentials.email, first_name: 'Velin', last_name: 'Test' }) }, 200);
  const customer = await login('customer', customerCredentials.email, customerCredentials.password);
  const profile = await expect('/store/customers/me', { headers: { ...customer, 'x-publishable-api-key': key } }, 200);
  assert.equal(profile.customer.email, customerCredentials.email);
  await expect('/admin/products', { headers: customer }, 401);
  await expect('/vendor/products', { headers: { ...customer, 'x-seller-id': ownId } }, 401);
  if (process.env.SMOKE_RUN_CHECKOUT === '1') {
    const storeHeaders = { ...customer, 'Content-Type': 'application/json', 'x-publishable-api-key': key };
    const regions = await expect('/store/regions', { headers: storeHeaders }, 200);
    const region = regions.regions.find(r => r.countries?.some(c => c.iso_2 === 'de'));
    assert.ok(region, 'Expected a synthetic region covering Germany');
    async function offersFor(sellerId) {
      const params = new URLSearchParams({ region_id: region.id, seller_id: sellerId, limit: '50', fields: '+calculated_price,+inventory_quantity' });
      return (await expect('/store/offers?' + params, { headers: storeHeaders }, 200)).offers.filter(offer => offer.in_stock && offer.calculated_price);
    }
    const ownOffers = await offersFor(ownId), otherOffers = await offersFor(otherId);
    const first = ownOffers.find(offer => otherOffers.some(otherOffer => otherOffer.variant_id !== offer.variant_id));
    const second = otherOffers.find(offer => offer.variant_id !== first?.variant_id);
    assert.ok(first && second, 'Expected two in-stock offers from distinct sellers and variants');
    const created = await expect('/store/carts', { method: 'POST', headers: storeHeaders, body: JSON.stringify({ region_id: region.id }) }, 200);
    const cartId = created.cart.id;
    for (const offer of [first, second]) await expect(`/store/carts/${cartId}/line-items`, { method: 'POST', headers: storeHeaders, body: JSON.stringify({ offer_id: offer.id, quantity: 1 }) }, 200);
    const address = { first_name: 'Synthetic', last_name: 'Customer', address_1: '1 Example Street', city: 'Berlin', postal_code: '10115', country_code: 'de' };
    await expect(`/store/carts/${cartId}`, { method: 'POST', headers: storeHeaders, body: JSON.stringify({ email: customerCredentials.email, shipping_address: address, billing_address: address }) }, 200);
    const { shipping_options: shipping } = await expect(`/store/shipping-options?cart_id=${cartId}`, { headers: storeHeaders }, 200);
    for (const id of [ownId, otherId]) {
      assert.ok(shipping[id]?.[0]?.id, 'Expected a shipping option for each seller');
      await expect(`/store/carts/${cartId}/shipping-methods`, { method: 'POST', headers: storeHeaders, body: JSON.stringify({ option_id: shipping[id][0].id }) }, 200);
    }
    const collection = await expect('/store/payment-collections', { method: 'POST', headers: storeHeaders, body: JSON.stringify({ cart_id: cartId }) }, 200);
    await expect(`/store/payment-collections/${collection.payment_collection.id}/payment-sessions`, { method: 'POST', headers: storeHeaders, body: JSON.stringify({ provider_id: 'pp_system_default' }) }, 200);
    const complete = await expect(`/store/carts/${cartId}/complete`, { method: 'POST', headers: storeHeaders, body: '{}' }, 200);
    assert.equal(complete.type, 'order_group');
    assert.equal(complete.order_group.seller_count, 2);
    assert.equal(complete.order_group.orders.length, 2);
    const history = await expect('/store/orders', { headers: storeHeaders }, 200);
    assert.ok(complete.order_group.orders.every(order => history.orders.some(entry => entry.id === order.id)), 'Customer order history must include both seller orders');
    const unrelated = { email: `m39-other-${Date.now()}@example.test`, password: 'SyntheticLocal123!' };
    const unrelatedRegistration = await expect('/auth/customer/emailpass/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(unrelated) }, 200);
    await expect('/store/customers', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + unrelatedRegistration.token, 'x-publishable-api-key': key }, body: JSON.stringify({ email: unrelated.email, first_name: 'Synthetic' }) }, 200);
    const unrelatedToken = await login('customer', unrelated.email, unrelated.password);
    const unrelatedHeaders = { ...unrelatedToken, 'x-publishable-api-key': key };
    await expect('/store/customers/me/addresses', { method: 'POST', headers: storeHeaders, body: JSON.stringify(address) }, 200);
    const addresses = await expect('/store/customers/me/addresses', { headers: storeHeaders }, 200);
    assert.ok(addresses.addresses.length, 'Expected a synthetic customer address');
    const addressId = addresses.addresses[0].id;
    const otherAddress = await request(`/store/customers/me/addresses/${addressId}`, { headers: unrelatedHeaders });
    assert.ok([403, 404].includes(otherAddress.response.status), 'Another customer must not retrieve the address');
    const otherAddressUpdate = await request(`/store/customers/me/addresses/${addressId}`, { method: 'POST', headers: { ...unrelatedHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ city: 'Synthetic Other' }) });
    assert.ok([403, 404].includes(otherAddressUpdate.response.status), 'Another customer must not edit the address');
    const unrelatedCart = await expect('/store/carts', { method: 'POST', headers: { ...unrelatedHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ region_id: region.id }) }, 200);
    await expect(`/store/carts/${cartId}`, { headers: unrelatedHeaders }, 404);
    await expect(`/store/carts/${cartId}?cart_id=${unrelatedCart.cart.id}`, { headers: unrelatedHeaders }, 404);
    await expect(`/store/carts/${cartId}`, { headers: { 'x-publishable-api-key': key } }, 401);
    await expect(`/store/shipping-options?cart_id=${cartId}`, { headers: unrelatedHeaders }, 404);
    await expect(`/store/shipping-options/${shipping[ownId][0].id}/calculate`, { method: 'POST', headers: { ...unrelatedHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ cart_id: cartId }) }, 404);
    const spoofedShipping = await request(`/store/shipping-options/${shipping[ownId][0].id}/calculate?cart_id=${unrelatedCart.cart.id}`, { method: 'POST', headers: { ...unrelatedHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ cart_id: cartId }) });
    assert.ok([400, 404].includes(spoofedShipping.response.status), 'Forged shipping cart ID must be rejected');
    await expect(`/store/carts/${cartId}/line-items`, { method: 'POST', headers: { ...unrelatedHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ offer_id: first.id, quantity: 1 }) }, 404);
    await expect('/store/payment-collections', { method: 'POST', headers: { ...unrelatedHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ cart_id: cartId }) }, 404);
    const spoofedPayment = await request(`/store/payment-collections?cart_id=${unrelatedCart.cart.id}`, { method: 'POST', headers: { ...unrelatedHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ cart_id: cartId }) });
    assert.ok([400, 404].includes(spoofedPayment.response.status), 'Forged payment cart ID must be rejected');
    await expect(`/store/payment-collections/${collection.payment_collection.id}/payment-sessions`, { method: 'POST', headers: { ...unrelatedHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ provider_id: 'pp_system_default' }) }, 404);
    const unrelatedHistory = await expect('/store/orders', { headers: unrelatedHeaders }, 200);
    assert.ok(complete.order_group.orders.every(order => !unrelatedHistory.orders.some(entry => entry.id === order.id)), 'Another customer must not see these orders');
    const inaccessible = await request(`/store/orders/${complete.order_group.orders[0].id}`, { headers: unrelatedHeaders });
    assert.ok([403, 404].includes(inaccessible.response.status), 'Another customer must not retrieve the order');
    await expect(`/store/orders/${complete.order_group.orders[0].id}`, { headers: storeHeaders }, 200);
    await expect(`/store/orders/${complete.order_group.orders[0].id}`, { headers: { 'x-publishable-api-key': key } }, 401);
    const repeated = await expect(`/store/carts/${cartId}/complete`, { method: 'POST', headers: storeHeaders, body: '{}' }, 200);
    assert.equal(repeated.order_group.id, complete.order_group.id, 'Repeated checkout must return the same group');
    const orderIds = complete.order_group.orders.map(order => order.id);
    for (const [headers, sellerId] of [[seller, ownId], [other, otherId]]) {
      const scopedHeaders = { ...headers, 'Content-Type': 'application/json', 'x-seller-id': sellerId };
      let ownOrder;
      let rejected = 0;
      for (const id of orderIds) {
        const result = await request(`/vendor/orders/${id}`, { headers: scopedHeaders });
        if (result.response.status === 200) ownOrder = result.body.order;
        else if ([403, 404].includes(result.response.status)) rejected++;
      }
      assert.ok(ownOrder && rejected === 1, 'Seller must only access its own order');
      const location = shipping[sellerId][0].service_zone?.fulfillment_set?.location?.id;
      assert.ok(location, 'Expected seller stock location');
      await expect(`/vendor/orders/${ownOrder.id}/fulfillments`, { method: 'POST', headers: scopedHeaders, body: JSON.stringify({ requires_shipping: true, location_id: location, items: ownOrder.items.map(item => ({ id: item.id, quantity: item.quantity })) }) }, 200);
      const refreshed = await expect(`/vendor/orders/${ownOrder.id}`, { headers: scopedHeaders }, 200);
      assert.equal(refreshed.order.fulfillment_status, 'fulfilled');
      assert.equal(refreshed.order.payment_status, 'authorized');
    }
    console.log('Two-seller synthetic checkout and manual fulfillment passed; no real payment or COD.');
    if (process.env.SMOKE_RUN_CANCEL === '1') {
      const newCart = (await expect('/store/carts', { method: 'POST', headers: storeHeaders, body: JSON.stringify({ region_id: region.id }) }, 200)).cart.id;
      for (const offer of [first, second]) await expect(`/store/carts/${newCart}/line-items`, { method: 'POST', headers: storeHeaders, body: JSON.stringify({ offer_id: offer.id, quantity: 1 }) }, 200);
      await expect(`/store/carts/${newCart}`, { method: 'POST', headers: storeHeaders, body: JSON.stringify({ email: customerCredentials.email, shipping_address: address, billing_address: address }) }, 200);
      const options = (await expect(`/store/shipping-options?cart_id=${newCart}`, { headers: storeHeaders }, 200)).shipping_options;
      for (const id of [ownId, otherId]) await expect(`/store/carts/${newCart}/shipping-methods`, { method: 'POST', headers: storeHeaders, body: JSON.stringify({ option_id: options[id][0].id }) }, 200);
      const payment = await expect('/store/payment-collections', { method: 'POST', headers: storeHeaders, body: JSON.stringify({ cart_id: newCart }) }, 200);
      await expect(`/store/payment-collections/${payment.payment_collection.id}/payment-sessions`, { method: 'POST', headers: storeHeaders, body: JSON.stringify({ provider_id: 'pp_system_default' }) }, 200);
      const group = await expect(`/store/carts/${newCart}/complete`, { method: 'POST', headers: storeHeaders, body: '{}' }, 200);
      const firstHeaders = { ...seller, 'Content-Type': 'application/json', 'x-seller-id': ownId };
      const secondHeaders = { ...other, 'Content-Type': 'application/json', 'x-seller-id': otherId };
      let firstOrder, secondOrder;
      for (const entry of group.order_group.orders) {
        const a = await request(`/vendor/orders/${entry.id}`, { headers: firstHeaders });
        const b = await request(`/vendor/orders/${entry.id}`, { headers: secondHeaders });
        if (a.response.status === 200) firstOrder = a.body.order;
        if (b.response.status === 200) secondOrder = b.body.order;
      }
      assert.ok(firstOrder && secondOrder && firstOrder.id !== secondOrder.id, 'Expected two separately owned synthetic orders');
      await expect(`/vendor/orders/${firstOrder.id}/cancel`, { method: 'POST', headers: firstHeaders, body: '{}' }, 200);
      const after = await expect(`/vendor/orders/${secondOrder.id}`, { headers: secondHeaders }, 200);
      assert.equal(after.order.status, secondOrder.status, 'Cancellation must not change the other seller order status');
      assert.equal(after.order.payment_status, secondOrder.payment_status, 'Cancellation must not alter the other seller payment status');
      const again = await request(`/vendor/orders/${firstOrder.id}/cancel`, { method: 'POST', headers: firstHeaders, body: '{}' });
      assert.ok([200, 400, 409].includes(again.response.status), 'Unexpected repeated cancellation response');
      console.log('Synthetic seller cancellation isolation checked; financial settlement not verified.');
    }
  }
  console.log('Smoke checks passed.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
