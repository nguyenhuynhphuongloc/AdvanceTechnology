import CreateOffer from '@/components/commerce/CreateOffer';
import { commerceMode } from '@/lib/commerce/config';
export default function Page() { return commerceMode ? <CreateOffer /> : <p>Trang này chỉ hỗ trợ chế độ Commerce.</p>; }
