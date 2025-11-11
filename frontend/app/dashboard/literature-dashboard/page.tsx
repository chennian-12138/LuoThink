import LiteratureSearch from '@/components/dashboard/literature-dashboard';
import {
  getProducts,
  getSubscription,
  getUser,
  getUserDetails
} from '@/utils/supabase/queries';
import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';

export default async function LiteratureSearchPage() {
  const supabase = await createClient();
  
  const [user, userDetails, products, subscription] = await Promise.all([
    getUser(supabase),
    getUserDetails(supabase),
    getProducts(supabase),
    getSubscription(supabase)
  ]);

  if (!user) {
    redirect('/dashboard/signin');
  }

  return (
    <LiteratureSearch
      user={user}
      userDetails={userDetails}
      products={products}
      subscription={subscription}
    />
  );
}