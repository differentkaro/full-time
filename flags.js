// League name -> country flag code (files in flags/<code>.svg). Order matters:
// specific country names first, then international competitions, then generic league names.
(function () {
    'use strict';
    const COUNTRY = [
        ['gb-nir', 'northern ireland'],
        ['gb-sct', 'scottish|scotland'],
        ['gb-wls', 'welsh|wales'],
        ['gb-eng', 'english|england'],
        ['es', 'spanish|spain|laliga|la liga'],
        ['it', 'italian|italy'],
        ['de', 'german|germany'],
        ['fr', 'french|france'],
        ['nl', 'dutch|netherlands|holland'],
        ['pt', 'portuguese|portugal'],
        ['be', 'belgian|belgium'],
        ['tr', 'turkish|turkey|turkiye'],
        ['gr', 'greek|greece'],
        ['br', 'brazilian|brazil|brasileiro'],
        ['ar', 'argentine|argentinian|argentina'],
        ['us', 'american|usa|united states'],
        ['mx', 'mexican|mexico'],
        ['sa', 'saudi'],
        ['jp', 'japanese|japan'],
        ['kr', 'korean|korea'],
        ['cn', 'chinese|china'],
        ['au', 'australian|australia'],
        ['dz', 'algerian|algeria'],
        ['tn', 'tunisian|tunisia'],
        ['ma', 'moroccan|morocco'],
        ['eg', 'egyptian|egypt'],
        ['ng', 'nigerian|nigeria'],
        ['za', 'south african|south africa'],
        ['ru', 'russian|russia'],
        ['ua', 'ukrainian|ukraine'],
        ['ch', 'swiss|switzerland'],
        ['at', 'austrian|austria'],
        ['dk', 'danish|denmark'],
        ['se', 'swedish|sweden'],
        ['no', 'norwegian|norway'],
        ['pl', 'polish|poland'],
        ['cz', 'czech'],
        ['hr', 'croatian|croatia'],
        ['rs', 'serbian|serbia'],
        ['ro', 'romanian|romania'],
        ['ie', 'irish|ireland'],
        ['in', 'indian|india'],
        ['qa', 'qatar'],
        ['ae', 'uae|emirates'],
        ['co', 'colombian|colombia'],
        ['cl', 'chilean|chile'],
        ['uy', 'uruguayan|uruguay'],
        ['et', 'ethiopia'],
        ['aw', 'aruba'],
        ['mm', 'myanmar'],
        ['id', 'indonesia'],
        ['vn', 'vietnam|v\\.?\\s?league'],
        ['th', 'thai'],
        ['my', 'malaysia'],
        ['sg', 'singapore'],
        ['hk', 'hong kong'],
        ['ir', 'iran'],
        ['iq', 'iraq'],
        ['jo', 'jordan'],
        ['kw', 'kuwait'],
        ['bh', 'bahrain'],
        ['om', 'oman'],
        ['lb', 'lebanon'],
        ['uz', 'uzbekistan'],
        ['gh', 'ghana'],
        ['ke', 'kenya'],
        ['ug', 'uganda'],
        ['tz', 'tanzania'],
        ['zm', 'zambia'],
        ['zw', 'zimbabwe'],
        ['cm', 'cameroon'],
        ['sn', 'senegal'],
        ['ci', 'ivory coast'],
        ['ve', 'venezuela'],
        ['pe', 'peru'],
        ['ec', 'ecuador'],
        ['py', 'paraguay'],
        ['bo', 'bolivia'],
        ['cr', 'costa rica'],
        ['fi', 'finnish|finland'],
        ['is', 'icelandic|iceland'],
        ['hu', 'hungarian|hungary'],
        ['bg', 'bulgarian|bulgaria'],
        ['sk', 'slovak|slovakia'],
        ['si', 'slovenia'],
        ['cy', 'cyprus'],
        ['il', 'israel'],
        ['nz', 'new zealand']
    ];
    const INTL = [
        ['eu', 'champions league|europa|conference league|uefa|\\beuro\\b|european'],
        [null, 'world cup|fifa|friendl|international|afcon|africa cup|copa|concacaf|libertadores|sudamericana|nations league|\\bafc\\b|\\bcaf\\b|olympic']
    ];
    const GENERIC = [
        ['gb-eng', 'premier league|championship'],
        ['it', 'serie a|serie b'],
        ['de', 'bundesliga'],
        ['fr', 'ligue 1|ligue 2'],
        ['nl', 'eredivisie'],
        ['us', '\\bmls\\b'],
        ['jp', '\\bj\\s?1\\b|\\bj\\s?2\\b|\\bj\\.?\\s?league'],
        ['kr', 'k league'],
        ['au', 'a-league']
    ];
    const compile = (tbl) => tbl.map(([code, kw]) => [code, new RegExp('(?:^|[^a-z])(?:' + kw + ')(?![a-z])', 'i')]);
    const TABLES = [COUNTRY, INTL, GENERIC].map(compile);

    // Returns a flag code, or null for no-country (international) / unknown.
    function flagFor(league) {
        const s = String(league || '');
        for (const tbl of TABLES) {
            for (const [code, re] of tbl) if (re.test(s)) return code;
        }
        return null;
    }
    window.flagFor = flagFor;
    window.FLAG_CODES = [...new Set([...COUNTRY, ...INTL, ...GENERIC].map((e) => e[0]).filter(Boolean))];
})();
