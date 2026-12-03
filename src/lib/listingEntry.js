// Where «Подати оголошення» leads, for every button that offers it.
//
// The composer is a panel inside the ONE account (`/account?tab=listings&new=1`),
// and a visitor can only reach it by walking through the doors that actually
// exist for their state: sign in, open a shop, wait for the application, or the
// composer itself. The header, the mobile menu and the home page banner all ask
// this function, so three buttons on the same screen can never disagree about
// where «подати оголошення» goes.
export const LISTING_COMPOSER_PATH = '/account?tab=listings&new=1'

export function postListingPath({ user, seller } = {}) {
  if (!user) return '/login?next=/seller/register'
  if (seller?.status === 'approved') return LISTING_COMPOSER_PATH
  if (seller) return '/seller/pending'
  return '/seller/register'
}

export default postListingPath
