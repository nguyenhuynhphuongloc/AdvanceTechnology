export const commerceMode = process.env.NEXT_PUBLIC_VELIN_BACKEND_MODE === 'commerce';
export type Actor = 'customer' | 'member' | 'user';
export const cookieName = (actor: Actor) => `velin_commerce_${actor}`;
