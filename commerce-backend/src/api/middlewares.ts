import { defineMiddlewares } from "@medusajs/medusa";
import { authenticate, type AuthenticatedMedusaRequest, type MedusaResponse, type MedusaNextFunction } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

async function requireOwnedOrder(req: AuthenticatedMedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
    const { data } = await query.graph({ entity: 'order', fields: ['id'], filters: { id: req.params.id, customer_id: req.auth_context.actor_id } });
    if (!data.length) return res.status(404).json({ message: 'Order not found' });
    next();
}

async function requireOwnedCart(req: AuthenticatedMedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
    const body = req.body as { cart_id?: unknown } | undefined;
    const path = req.originalUrl.split('?')[0];
    const id = path.startsWith('/store/carts/') ? req.params.id : path === '/store/shipping-options' ? (typeof req.query.cart_id === 'string' ? req.query.cart_id : undefined) : (typeof body?.cart_id === 'string' ? body.cart_id : undefined);
    if (!id) return res.status(400).json({ message: 'Cart id is required' });
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
    const { data } = await query.graph({ entity: 'cart', fields: ['id'], filters: { id, customer_id: req.auth_context.actor_id } });
    if (!data.length) return res.status(404).json({ message: 'Cart not found' });
    next();
}

async function requireOwnedPaymentCollection(req: AuthenticatedMedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
    const { data: links } = await query.graph({ entity: 'cart_payment_collection', fields: ['cart_id'], filters: { payment_collection_id: req.params.id } });
    const cartId = links[0]?.cart_id;
    if (!cartId) return res.status(404).json({ message: 'Payment collection not found' });
    const { data } = await query.graph({ entity: 'cart', fields: ['id'], filters: { id: cartId, customer_id: req.auth_context.actor_id } });
    if (!data.length) return res.status(404).json({ message: 'Payment collection not found' });
    next();
}

const customer = () => authenticate('customer', ['session', 'bearer']);

export default defineMiddlewares({
    routes: [
        { matcher: '/store/orders/:id', method: ['GET'], middlewares: [customer(), requireOwnedOrder] },
        { matcher: '/store/carts', method: ['POST'], middlewares: [customer()] },
        { matcher: '/store/carts/:id', middlewares: [customer(), requireOwnedCart] },
        { matcher: '/store/carts/:id/*', middlewares: [customer(), requireOwnedCart] },
        { matcher: '/store/shipping-options', method: ['GET'], middlewares: [customer(), requireOwnedCart] },
        { matcher: '/store/shipping-options/:id/calculate', method: ['POST'], middlewares: [customer(), requireOwnedCart] },
        { matcher: '/store/payment-collections', method: ['POST'], middlewares: [customer(), requireOwnedCart] },
        { matcher: '/store/payment-collections/:id/*', middlewares: [customer(), requireOwnedPaymentCollection] },
    ],
});
