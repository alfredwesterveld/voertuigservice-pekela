export const site = {
  name: 'Voertuigservice Pekela',
  tagline: 'Reparatie & Onderhoud',
  description:
    'Onafhankelijke garage in Oude Pekela voor onderhoud en reparatie van alle merken auto’s, bedrijfsauto’s, campers, aanhangers en motoren. Snelle service, eerlijk advies en scherpe tarieven.',
  url: 'https://www.voertuigservice.nl',
  address: {
    street: 'Aa-stroom 20a',
    postalCode: '9665 SK',
    city: 'Oude Pekela',
    country: 'NL',
  },
  phone: { display: '0597-676264', href: 'tel:+31597676264' },
  mobile: { display: '06-24937653', href: 'tel:+31624937653' },
  email: 'info@voertuigservice.nl',
  facebook: 'https://nl-nl.facebook.com/Voertuigservice/',
  maps: 'https://www.google.com/maps/search/?api=1&query=Aa-stroom+20a%2C+9665+SK+Oude+Pekela',
} as const;

export const fullAddress = `${site.address.street}, ${site.address.postalCode} ${site.address.city}`;

export type NavItem = {
  href: string;
  label: string;
};

export const navItems: NavItem[] = [
  { href: '/', label: 'Home' },
  { href: '/wat-doen-wij/', label: 'Wat doen wij?' },
  { href: '/grote-beurt/', label: 'Grote beurt' },
  { href: '/kleine-beurt/', label: 'Kleine beurt' },
  { href: '/banden/', label: 'Banden' },
  { href: '/apk/', label: 'APK' },
  { href: '/ruitschade/', label: 'Ruitschade' },
  { href: '/contact/', label: 'Contact' },
];

export type Service = {
  num: string;
  title: string;
  href: string;
  icon: string;
  blurb: string;
  linkLabel: string;
};

export const services: Service[] = [
  {
    num: '01',
    title: 'Grote beurt',
    href: '/grote-beurt/',
    icon: 'lucide:settings-2',
    blurb:
      'Diverse punten in, onder en om je auto worden gecontroleerd en indien nodig vervangen. Inclusief uitlezen met de diagnosecomputer.',
    linkLabel: 'Meer over de grote beurt',
  },
  {
    num: '02',
    title: 'Kleine beurt',
    href: '/kleine-beurt/',
    icon: 'lucide:droplets',
    blurb:
      'De vitale functies van je auto worden nagelopen: van banden en remmen tot accu, lampen en het verversen van olie en oliefilter.',
    linkLabel: 'Meer over de kleine beurt',
  },
  {
    num: '03',
    title: 'Banden',
    href: '/banden/',
    icon: 'lucide:disc-3',
    blurb:
      'Alle maten en merken banden, van prijsgunstige huismerkbanden tot A-merken. De meest gangbare maten zijn op voorraad.',
    linkLabel: 'Meer over banden',
  },
  {
    num: '04',
    title: 'APK',
    href: '/apk/',
    icon: 'lucide:shield-check',
    blurb:
      'De wettelijk verplichte algemene periodieke keuring voor je personenauto, bedrijfsauto of aanhanger.',
    linkLabel: 'Meer over APK',
  },
  {
    num: '05',
    title: 'Ruitschade',
    href: '/ruitschade/',
    icon: 'lucide:sparkles',
    blurb:
      'Wij bemiddelen in glasschade, ruitreparatie en ster-reparatie. Wij regelen alles voor je, samen met een lokale ondernemer.',
    linkLabel: 'Meer over ruitschade',
  },
  {
    num: '06',
    title: 'Overige reparaties',
    href: '/wat-doen-wij/',
    icon: 'lucide:wrench',
    blurb:
      'Accu’s, schokbrekers, uitlaten, remmen, balanceren, diagnose en nog veel meer. In principe alles.',
    linkLabel: 'Bekijk alle werkzaamheden',
  },
];

export const vehicleTypes = [
  { icon: 'lucide:car', label: 'Auto’s' },
  { icon: 'lucide:truck', label: 'Bedrijfsauto’s' },
  { icon: 'lucide:caravan', label: 'Campers' },
  { icon: 'lucide:trailer', label: 'Aanhangwagens' },
  { icon: 'lucide:motorbike', label: 'Motoren' },
];

export const workshopItems = [
  { icon: 'lucide:disc-3', label: 'Banden en velgen', href: '/banden/', note: 'Lees meer over banden' },
  { icon: 'lucide:circle-gauge', label: 'Balanceren' },
  { icon: 'lucide:battery-charging', label: 'Accu’s' },
  { icon: 'lucide:waypoints', label: 'Schokbrekers' },
  { icon: 'lucide:wind', label: 'Uitlaten' },
  { icon: 'lucide:circle-dot', label: 'Remmen' },
  { icon: 'lucide:scan-line', label: 'Uitlezen met diagnosecomputer' },
  { icon: 'lucide:sparkles', label: 'Ruitreparaties', href: '/ruitschade/' },
  { icon: 'lucide:handshake', label: 'Bemiddeling in schadeherstel' },
];
