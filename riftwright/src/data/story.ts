export interface Speaker { id: string; name: string; role: string; color: string; icon: string }
export const SPEAKERS: Record<string, Speaker> = {
  oda: { id: 'oda', name: 'Oda Marsh', role: 'Dispatch', color: '#f2b622', icon: 'pocket-radio' },
  brack: { id: 'brack', name: 'Brack', role: 'Scrapyard', color: '#c8855a', icon: 'dwarf-face' },
  venn: { id: 'venn', name: 'Dr. Ilse Venn', role: 'Xenology', color: '#7de06b', icon: 'microscope' },
  tamp: { id: 'tamp', name: 'TAMPER', role: 'Workshop drone', color: '#5fe0c5', icon: 'vintage-robot' },
  sov: { id: 'sov', name: '???', role: 'Unknown carrier', color: '#c18bff', icon: 'all-seeing-eye' },
};
export interface Comm { id: string; who: string; when: string; text: string }
/** when: a progress key checked by the campaign. */
export const COMMS: Comm[] = [
  { id: 'c0', who: 'oda', when: 'start', text: 'Dispatch to workshop. You are the last builder on the Flats with a working crane. I have rifts opening over the mines and nobody to send. So: build something, and send that.' },
  { id: 'c1', who: 'brack', when: 'start', text: 'Heard you are open for business. If you ever run dry, I have a yard full of junk and I will let you weld it together for free. It will be terrible. It will walk.' },
  { id: 'c2', who: 'tamp', when: 'firstop', text: 'WELCOME BACK. INVENTORY: DENTED. SUGGESTION: SPEND EXPERIENCE POINTS IN THE WORKSHOP. THE MECH IS TEMPORARY. YOU ARE NOT.' },
  { id: 'c3', who: 'oda', when: 'firstloss', text: 'We saw it go down. You were not in it, that is the point of it. Bring what is left home, scrap what you cannot fix, and build the next one meaner.' },
  { id: 'c4', who: 'venn', when: 'boss:maw', text: 'You killed the Maw? I need tissue. I need all the tissue. Also: its heart is still beating, and I think you can build with it.' },
  { id: 'c5', who: 'oda', when: 'boss:maw', text: 'Flats are quiet for the first time in a year. Verdigris Mire is next. Pack something that does not rust.' },
  { id: 'c6', who: 'brack', when: 'tier2', text: 'Tier II plans, eh? Remember when you could not find the ignition? Come by the market, I have put the good crates out.' },
  { id: 'c7', who: 'venn', when: 'boss:queen', text: 'The Broodqueen was not in charge. She was taking requests. Something in the Glasslands sings, and the Brood come when it sings.' },
  { id: 'c8', who: 'tamp', when: 'thrall', text: 'QUERY: IS THE DECEASED ALIEN IN THE HANGAR A GUEST OR AN EMPLOYEE. PAYROLL REQUIRES AN ANSWER.' },
  { id: 'c9', who: 'sov', when: 'boss:prism', text: 'you took apart my voice. that is fine. i have others. i like what you do with the pieces.' },
  { id: 'c10', who: 'oda', when: 'boss:prism', text: 'Did you hear that? On every channel. ...We are not telling the towns about that. Hoarfrost garrison went dark last winter. Go see what is still standing.' },
  { id: 'c11', who: 'brack', when: 'boss:winter', text: 'Old Winter. I sold them the bearings for that thing. Thirty years on duty. Pour one out, then strip it for titanite. It would have wanted that.' },
  { id: 'c12', who: 'venn', when: 'boss:saint', text: 'Every mech you have ever lost was walking around in there. The Saint was collecting them. The rift does not build anything itself. It needs builders. It needs people like you.' },
  { id: 'c13', who: 'sov', when: 'boss:saint', text: 'come and see where the doors are made. bring your best one. i will bring mine.' },
  { id: 'c14', who: 'oda', when: 'boss:sovereign', text: 'It is closed. The big one is closed. I am crying on an open channel and I do not care. ...Workshop, there are more. Smaller, all over, and getting stronger. I suppose you had better keep building.' },
  { id: 'c15', who: 'sov', when: 'threat5', text: 'again. again. you break so well. did you think there was only one of me because you only met one?' },
  { id: 'c16', who: 'tamp', when: 'level20', text: 'MILESTONE: BUILDER LEVEL 20. THIS UNIT HAS UPDATED YOUR PERSONNEL FILE FROM "ADEQUATE" TO "RATHER GOOD". DO NOT LET IT AFFECT YOUR WELDS.' },
  { id: 'c17', who: 'brack', when: 'level40', text: 'There are kids in the yard building little yous out of cans. Just so you know what you did.' },
  { id: 'c18', who: 'venn', when: 'threat10', text: 'The deeper rifts are not reacting to the planet any more. They are reacting to you. I would call that flattering if it were not so many teeth.' },
];
