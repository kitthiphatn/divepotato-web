import * as migration_20261027_180301_initial from './20261027_180301_initial';
import * as migration_20261028_074547_home_hero_slides from './20261028_074547_home_hero_slides';
import * as migration_20261028_115304_login_with_username from './20261028_115304_login_with_username';
import * as migration_20261030_141416_site_map_location from './20261030_141416_site_map_location';
import * as migration_20261030_172212_online_payments from './20261030_172212_online_payments';
import * as migration_20261030_173851_slip_check from './20261030_173851_slip_check';
import * as migration_20261031_005616_shop_orders from './20261031_005616_shop_orders';
import * as migration_20261128_111032_role_permissions from './20261128_111032_role_permissions';
import * as migration_20261128_160249_remove_deposits from './20261128_160249_remove_deposits';
import * as migration_20261129_072513_site_font from './20261129_072513_site_font';
import * as migration_20261129_140646_growth_features from './20261129_140646_growth_features';
import * as migration_20261211_093340_boats from './20261211_093340_boats';
import * as migration_20261211_184651_pages from './20261211_184651_pages';
import * as migration_20261211_194158_top_menu from './20261211_194158_top_menu';
import * as migration_20261211_194728_contact_fab from './20261211_194728_contact_fab';

export const migrations = [
  {
    up: migration_20261027_180301_initial.up,
    down: migration_20261027_180301_initial.down,
    name: '20261027_180301_initial',
  },
  {
    up: migration_20261028_074547_home_hero_slides.up,
    down: migration_20261028_074547_home_hero_slides.down,
    name: '20261028_074547_home_hero_slides',
  },
  {
    up: migration_20261028_115304_login_with_username.up,
    down: migration_20261028_115304_login_with_username.down,
    name: '20261028_115304_login_with_username',
  },
  {
    up: migration_20261030_141416_site_map_location.up,
    down: migration_20261030_141416_site_map_location.down,
    name: '20261030_141416_site_map_location',
  },
  {
    up: migration_20261030_172212_online_payments.up,
    down: migration_20261030_172212_online_payments.down,
    name: '20261030_172212_online_payments',
  },
  {
    up: migration_20261030_173851_slip_check.up,
    down: migration_20261030_173851_slip_check.down,
    name: '20261030_173851_slip_check',
  },
  {
    up: migration_20261031_005616_shop_orders.up,
    down: migration_20261031_005616_shop_orders.down,
    name: '20261031_005616_shop_orders',
  },
  {
    up: migration_20261128_111032_role_permissions.up,
    down: migration_20261128_111032_role_permissions.down,
    name: '20261128_111032_role_permissions',
  },
  {
    up: migration_20261128_160249_remove_deposits.up,
    down: migration_20261128_160249_remove_deposits.down,
    name: '20261128_160249_remove_deposits',
  },
  {
    up: migration_20261129_072513_site_font.up,
    down: migration_20261129_072513_site_font.down,
    name: '20261129_072513_site_font',
  },
  {
    up: migration_20261129_140646_growth_features.up,
    down: migration_20261129_140646_growth_features.down,
    name: '20261129_140646_growth_features',
  },
  {
    up: migration_20261211_093340_boats.up,
    down: migration_20261211_093340_boats.down,
    name: '20261211_093340_boats',
  },
  {
    up: migration_20261211_184651_pages.up,
    down: migration_20261211_184651_pages.down,
    name: '20261211_184651_pages',
  },
  {
    up: migration_20261211_194158_top_menu.up,
    down: migration_20261211_194158_top_menu.down,
    name: '20261211_194158_top_menu',
  },
  {
    up: migration_20261211_194728_contact_fab.up,
    down: migration_20261211_194728_contact_fab.down,
    name: '20261211_194728_contact_fab'
  },
];
