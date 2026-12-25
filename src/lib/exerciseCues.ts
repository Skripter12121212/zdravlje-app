/**
 * Kratke, konkretne stvari za provjeru u ogledalu/osjećaju tijela po vježbi — standardne tehničke
 * smjernice (NSCA/ACE konsenzus), ne istraživački nalazi. Cilj: da korisnik zna ŠTO gledati kod
 * sebe, a ne samo vidjeti animaciju pokreta bez konteksta.
 */
export const EXERCISE_FORM_CUES: Record<string, string[]> = {
  'Potisak s klupe': [
    'Lopatice stisnute i prilijepljene za klupu cijelo vrijeme',
    'Šipka dodiruje donji dio prsa, ne vrat',
    'Stopala čvrsto na podu, mala prirodna krivina u donjem dijelu leđa',
  ],
  'Kosi potisak s klupe': [
    'Klupa pod 30-45°, ne strmije — strmije postaje vježba za ramena',
    'Šipka/bučice idu prema gornjem dijelu prsa, ne prema vratu',
    'Lopatice stisnute, ne podižu se s klupe',
  ],
  'Zaljubnice s bučicama': [
    'Laktovi blago savijeni cijelo vrijeme (ne zaključani, ne previše savijeni)',
    'Pokret kao "zagrljaj" — ruke se otvaraju u luku, ne spuštaju ravno dolje',
    'Osjeti rastezanje u prsima na dnu, ne u ramenu',
  ],
  Sklekovi: [
    'Tijelo u ravnoj liniji od glave do peta, kukovi ne vise ni strše',
    'Laktovi idu pod ~45° od tijela, ne ravno u stranu',
    'Prsa gotovo dodiruju pod',
  ],
  'Sklekovi širokim hvatom': [
    'Šake šire od ramena, laktovi više u stranu',
    'Tijelo i dalje ravna linija, kukovi ne propadaju',
  ],
  'Sklekovi s podignutim nogama': [
    'Noge na povišenju, tijelo i dalje ravna linija (ne lomi se u kuku)',
    'Veći naglasak na gornjem dijelu prsa — kontroliraj spuštanje',
  ],

  Čučanj: [
    'Koljena prate smjer stopala, ne upadaju prema unutra',
    'Kukovi idu do/ispod razine koljena (puna dubina) ako pokretljivost dopušta',
    'Leđa ostaju ravna cijelo vrijeme, pogled naprijed/blago gore',
    'Težina ravnomjerno na cijelom stopalu, ne samo na prstima',
  ],
  'Prednji čučanj': [
    'Laktovi visoko, nadlaktice gotovo paralelne s podom',
    'Trup ostaje uspravniji nego kod leđnog čučnja',
    'Koljena i dalje prate smjer stopala',
  ],
  'Čučanj s bučicom': [
    'Bučica uz prsa ili viseća između nogu — trup uspravan',
    'Ista pravila dubine i koljena kao kod čučnja sa šipkom',
  ],
  'Potisak nogama': [
    'Donji dio leđa ostaje prislonjen na naslon (ne odvaja se na dnu)',
    'Koljena ne idu previše prema unutra kod odguravanja',
    'Ne zaključavaj koljena naglo na vrhu pokreta',
  ],
  'Pregib nogu': [
    'Kukovi ostaju prislonjeni na jastuk/klupu, ne podižu se',
    'Pokret izvodi samo koljeno, ne ljuljaj se cijelim tijelom',
  ],
  'Opružanje nogu na spravi': [
    'Leđa prislonjena na naslon, ne izvijaju se',
    'Kontroliraj spuštanje — nemoj pustiti uteg da padne',
  ],
  'Rumunjsko mrtvo dizanje sa šipkom': [
    'Koljena samo blago savijena, pokret ide iz kuka (guraj stražnjicu unatrag)',
    'Šipka klizi uz noge, blizu tijela cijelo vrijeme',
    'Leđa ravna, osjeti rastezanje u stražnjoj loži, ne u donjem dijelu leđa',
  ],
  'Čučanj s tijelom': [
    'Ista pravila kao kod čučnja sa šipkom — koljena, dubina, ravna leđa',
  ],
  'Preskakanje vijače': [
    'Skoči nisko, odraz iz gležnjeva, ne iz koljena',
    'Laktovi uz tijelo, zapešća rotiraju vijaču',
  ],

  'Mrtvo dizanje': [
    'Šipka cijelo vrijeme blizu tijela (gotovo dodiruje noge)',
    'Leđa ravna, ne zaobljena — diži s kukovima i nogama, ne samo s leđima',
    'Ramena blago ispred šipke na početnoj poziciji',
    'Zadrži trbuh zategnut (brace) cijelo vrijeme dizanja',
  ],
  'Veslanje sa šipkom u pretklonu': [
    'Leđa ravna, pretklon ~45°, ne zaobljuj donji dio leđa',
    'Šipka ide prema donjem dijelu trbuha, laktovi uz tijelo',
  ],
  'Veslanje s utegom': [
    'Leđa ravna (paralelna s podom ili blizu toga)',
    'Povuci lakat unatrag i malo prema gore, ne samo prema gore',
  ],
  Zgibovi: [
    'Počni iz potpuno ispruženih ruku (visak)',
    'Brada iznad šipke na vrhu, kontroliraj spuštanje (ne padaj)',
  ],
  'Lat povlačenje na spravi': [
    'Lagani zaklon unatrag, šipka ide prema gornjem dijelu prsa',
    'Povlači laktovima prema dolje, ne samo rukama',
  ],
  'Veslanje na spravi': [
    'Leđa uspravna, ne ljuljaj se naprijed-nazad da "pomogneš" pokretu',
    'Stisni lopatice na kraju pokreta',
  ],
  'Guma veslanje': [
    'Leđa uspravna, lakat povlači unatrag uz tijelo',
  ],
  Superman: [
    'Podiži ruke i noge istovremeno, bez trzaja',
    'Gledaj u pod da vrat ostane neutralan',
  ],

  'Potisak iznad glave': [
    'Šipka/bučice idu ravno gore iznad ramena, ne ispred glave',
    'Trbuh zategnut da donji dio leđa ne propada u luk',
  ],
  'Potisak sa šipkom iznad glave': [
    'Isto kao s bučicama — šipka ravno gore, trbuh zategnut',
    'Glava se malo pomakne unatrag da šipka prođe pored lica',
  ],
  'Arnoldov potisak': [
    'Rotacija dlanova iz sebe prema van tijekom potiskivanja',
    'Kontroliraj rotaciju, ne žuri',
  ],
  'Bočno podizanje bučica': [
    'Lagana savijenost lakta, ne zaključan',
    'Diži do visine ramena, ne iznad — i ne njišaj tijelom za zalet',
  ],
  'Zaklon pretklon bučicama': [
    'Pretklon iz kukova, leđa ravna',
    'Diži bučice u stranu i malo unatrag, laktovi blago savijeni',
  ],
  'Guma povlačenje za ramena': [
    'Ruke idu u stranu i unatrag u visini ramena (face-pull pokret)',
    'Stisni lopatice na kraju',
  ],

  'Biceps pregib': [
    'Laktovi uz tijelo, ne njišu se naprijed-nazad',
    'Ne koristi zalet tijelom — pokret rade samo podlaktice',
  ],
  'Pregib sa šipkom': ['Laktovi fiksni uz tijelo cijelo vrijeme', 'Zapešća ravna, ne lome se'],
  'Hammer pregib': ['Dlan okrenut prema tijelu cijelo vrijeme', 'Laktovi uz tijelo'],
  'Koncentracijski pregib': [
    'Lakat oslonjen na unutarnju stranu natkoljenice',
    'Potpuna kontrola, bez zaleta',
  ],
  'Pregib na klupi uz nagib': [
    'Ruka visi iza tijela — osjeti rastezanje na dnu',
    'Laktovi ostaju iza linije tijela cijelo vrijeme',
  ],
  'Guma biceps pregib': ['Laktovi uz tijelo', 'Kontroliraj povratak, ne pusti gumu da "odskoči" ruku'],

  'Triceps ekstenzija': [
    'Laktovi uz glavu, pokazuju prema gore (ne u stranu)',
    'Samo podlaktica se giba, nadlaktica fiksna',
  ],
  'Francuski potisak na klupi': [
    'Laktovi uz glavu cijelo vrijeme, ne se šire u stranu',
    'Spusti šipku prema čelu/iza glave, osjeti rastezanje tricepsa',
  ],
  'Uski potisak sa šipkom': [
    'Hvat nešto uži od ramena, laktovi blizu tijela (ne šire se van)',
    'Šipka ide prema donjem dijelu prsa',
  ],
  'Zgibovi na klupi uskim hvatom': [
    'Trup uspravan (ne pretklonjen previše naprijed — to prebacuje na prsa)',
    'Laktovi uz tijelo tijekom spuštanja',
  ],
  'Triceps ekstenzija s gumom': ['Laktovi fiksni uz tijelo ili uz glavu, ovisno o varijanti'],

  'Hip thrust': [
    'Gornja leđa oslonjena na klupu, brada blago uvučena',
    'Na vrhu puna ekstenzija kuka — stisni stražnjicu, ne izvijaj donji dio leđa',
  ],
  'Bugarski čučanj': [
    'Prednje stopalo dovoljno ispred tijela da koljeno ne ide preko prstiju',
    'Trup uspravan, spuštaj se ravno dolje',
  ],
  'Zakoračaj s utegom': [
    'Dug korak naprijed, koljeno iza linije prstiju na dnu',
    'Trup uspravan cijelo vrijeme',
  ],
  'Rumunjsko mrtvo dizanje s bučicama': [
    'Isto kao RDL sa šipkom — pokret iz kuka, leđa ravna, bučice uz noge',
  ],
  'Guzični most': [
    'Puna ekstenzija kuka na vrhu, stisni stražnjicu',
    'Ne izvijaj donji dio leđa da "dodaš" visinu',
  ],
  'Guma kick-back': ['Trup fiksan, pokret dolazi samo iz kuka', 'Kontroliraj povratak noge'],

  Trbušnjaci: ['Pokret iz trbuha, ne povlači se za vrat rukama', 'Izdahni na podizanju'],
  Plank: [
    'Tijelo ravna linija od glave do peta, kukovi ne vise ni strše',
    'Trbuh i stražnjica zategnuti cijelo vrijeme',
  ],
  'Ruski twist': ['Kontroliraj rotaciju, ne baci uteg', 'Leđa ravna, ne grbava'],
  'Bočna daska': ['Tijelo ravna linija sa strane, kukovi se ne spuštaju', 'Lakat točno ispod ramena'],
  'Podizanje nogu u visu': [
    'Minimalno ljuljanje tijela, pokret rade trbušnjaci, ne zalet',
    'Kontroliraj spuštanje nogu',
  ],
  'Biciklistički trbušnjaci': ['Spor, kontroliran pokret — ne brzina', 'Lakat ide prema suprotnom koljenu, ne vrat povlači ruka'],
  'Penjač (mountain climbers)': [
    'Kukovi ostaju nisko, tijelo ravna linija',
    'Koljeno ide prema prsima, ne u stranu',
  ],
  'Mrtvi kukac': ['Donji dio leđa pritisnut na pod cijelo vrijeme', 'Spuštaj suprotnu ruku i nogu sporo i kontrolirano'],
  'Obrnuti trbušnjak': ['Pokret diže zdjelicu s poda, ne samo noge u zraku', 'Bez zamaha nogama'],

  'Uspon na prste stojeći': ['Puni opseg — spusti petu ispod razine stepenice, podigni do vrha prstiju', 'Koljena ispružena (ravna) — ovo cilja gastrocnemius'],
  'Uspon na prste s bučicama': ['Isto kao stojeći, dodana kilaža', 'Puni opseg pokreta, bez poskakivanja'],
  'Uspon na prste na spravi': ['Puni opseg, kontroliraj spuštanje', 'Koljena ravna'],
  'Sjedeći uspon na prste': [
    'Koljeno savijeno pod ~90° cijelo vrijeme — ovo cilja soleus, ne gastrocnemius',
    'Puni opseg pokreta, ne samo mali trzaji',
  ],
};
