export type Actor = 'customer' | 'member' | 'user';
export const cookieName = (actor: Actor) => `velin_commerce_${actor}`;
