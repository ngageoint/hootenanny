var assert = require('assert'),
    osmtogeojson = require('osmtogeojson'),
    DOMParser = new require('@xmldom/xmldom').DOMParser,
    parser = new DOMParser();

var server = require('../TranslationServer.js');

function tagXml(tags) {
    return Object.keys(tags).map(function (key) {
        return '<tag k="' + key + '" v="' + tags[key] + '"/>';
    }).join('');
}

function areaXml(tags) {
    return '<osm version="0.6" upload="true" generator="hootenanny">\
                <node id="-10" action="modify" visible="true" lat="0.68307256979" lon="18.45073925651" />\
                <node id="-11" action="modify" visible="true" lat="0.68341620728" lon="18.45091527847" />\
                <node id="-12" action="modify" visible="true" lat="0.68306209303" lon="18.45157116983" />\
                <node id="-13" action="modify" visible="true" lat="0.68270797876" lon="18.45141400736" />\
                <way id="-19" action="modify" visible="true">\
                    <nd ref="-10" />\
                    <nd ref="-11" />\
                    <nd ref="-12" />\
                    <nd ref="-13" />\
                    <nd ref="-10" />\
                    ' + tagXml(tags) + '\
                </way>\
            </osm>';
}

function pointXml(tags) {
    return '<osm version="0.6" upload="true" generator="hootenanny">\
                <node id="-10" action="modify" visible="true" lat="0.68307256979" lon="18.45073925651">\
                    ' + tagXml(tags) + '\
                </node>\
            </osm>';
}

function lineXml(tags) {
    return '<osm version="0.6" upload="true" generator="hootenanny">\
                <node id="-10" action="modify" visible="true" lat="0.68307256979" lon="18.45073925651" />\
                <node id="-13" action="modify" visible="true" lat="0.68270797876" lon="18.45141400736" />\
                <way id="-19" action="modify" visible="true">\
                    <nd ref="-10" />\
                    <nd ref="-13" />\
                    ' + tagXml(tags) + '\
                </way>\
            </osm>';
}

function translateToTds(osmXml) {
    return server.handleInputs({
        osm: osmXml,
        method: 'POST',
        translation: 'TDSv71',
        path: '/translateTo'
    });
}

function translateFromTds(tdsXml) {
    return server.handleInputs({
        osm: tdsXml,
        method: 'POST',
        translation: 'TDSv71',
        path: '/translateFrom'
    });
}

function getTags(xmlStr, schema) {
    var xml = parser.parseFromString(xmlStr);
    var gj = osmtogeojson(xml);

    assert.strictEqual(xml.getElementsByTagName("osm")[0].getAttribute("schema"), schema);

    return gj.features[0].properties;
}

function assertForward(osmXml, expectedTags) {
    var tags = getTags(translateToTds(osmXml), 'TDSv71');

    Object.keys(expectedTags).forEach(function (key) {
        assert.strictEqual(tags[key], expectedTags[key]);
    });

    assert.strictEqual(tags['OTH'], undefined);
}

function assertRoundTrip(osmXml, expectedTags, removedTags) {
    var osmTags = getTags(translateFromTds(translateToTds(osmXml)), 'OSM');

    Object.keys(expectedTags).forEach(function (key) {
        assert.strictEqual(osmTags[key], expectedTags[key]);
    });

    removedTags.forEach(function (key) {
        assert.strictEqual(osmTags[key], undefined);
    });
}

describe('TDS71 Rule Updates', function () {

    it('should translate tourism=hotel and barrier=wall area to AL020 accommodation hotel', function () {
        var data = areaXml({
            'tourism': 'hotel',
            'barrier': 'wall'
        });

        assertForward(data, {
            'F_CODE': 'AL020',
            'FFN': '550',
            'FFN2': '551'
        });
        assertRoundTrip(data, {'tourism': 'hotel'}, ['barrier', 'landuse', 'use']);
    });

    it('should translate amenity=cinema and building=retail area to AL013 cinema', function () {
        var data = areaXml({
            'amenity': 'cinema',
            'building': 'retail'
        });

        assertForward(data, {
            'F_CODE': 'AL013',
            'FFN': '890',
            'FFN2': '594'
        });
        assertRoundTrip(data, {'amenity': 'cinema', 'building': 'retail'}, ['amenity:2', 'use', 'use:2']);
    });

    it('should translate man_made=wastewater_plant area to AL010 water treatment plant', function () {
        var data = areaXml({
            'man_made': 'wastewater_plant'
        });

        assertForward(data, {
            'F_CODE': 'AL010',
            'FFN': '350',
            'FFN2': '360',
            'FFN3': '362'
        });
        assertRoundTrip(data, {'man_made': 'wastewater_plant'}, ['facility', 'use', 'use:2', 'use:3']);
    });

    it('should translate amenity=exhibition_centre and building=commercial area to AL020 exhibition centre', function () {
        var data = areaXml({
            'amenity': 'exhibition_centre',
            'building': 'commercial'
        });

        assertForward(data, {
            'F_CODE': 'AL020',
            'FFN': '970',
            'FFN2': '579'
        });
        assertRoundTrip(data, {'amenity': 'exhibition_centre', 'building': 'commercial'}, ['landuse', 'use', 'amenity:2']);
    });

    it('should translate amenity=courthouse area to AL013 courthouse', function () {
        var data = areaXml({
            'amenity': 'courthouse'
        });

        assertForward(data, {
            'F_CODE': 'AL013',
            'FFN': '830',
            'FFN2': '831',
            'FFN3': '840'
        });
        assertRoundTrip(data, {'amenity': 'courthouse', 'building': 'yes'}, ['use', 'use:2', 'amenity:3']);
    });

    it('should translate landuse=civic_admin and office=government area to AL010 civic administration', function () {
        var data = areaXml({
            'landuse': 'civic_admin',
            'office': 'government'
        });

        assertForward(data, {
            'F_CODE': 'AL010',
            'FFN': '808',
            'FFN2': '811',
            'FFN3': '822'
        });
        assertRoundTrip(data, {'landuse': 'civic_admin', 'office': 'government'}, ['facility', 'use', 'use:2', 'use:3']);
    });

    it('should translate leisure=sports_centre area to AL010 sports centre', function () {
        var data = areaXml({
            'leisure': 'sports_centre'
        });

        assertForward(data, {
            'F_CODE': 'AL010',
            'FFN': '900',
            'FFN2': '912'
        });
        assertRoundTrip(data, {'leisure': 'sports_centre'}, ['facility', 'use', 'use:2']);

        data = areaXml({
            'leisure': 'sports_centre',
            'building': 'yes'
        });

        assertForward(data, {
            'F_CODE': 'AL010',
            'FFN': '900',
            'FFN2': '912'
        });
        assertRoundTrip(data, {'leisure': 'sports_centre'}, ['building', 'facility', 'use', 'use:2']);
    });

    it('should translate depot=bus and industrial=depot area to AL010 bus depot', function () {
        var data = areaXml({
            'depot': 'bus',
            'industrial': 'depot',
            'landuse': 'industrial'
        });

        assertForward(data, {
            'F_CODE': 'AL010',
            'FFN': '99',
            'FFN2': '340',
            'FFN3': '343'
        });
        assertRoundTrip(data, {'depot': 'bus', 'industrial': 'depot'}, ['facility', 'landuse', 'use', 'use:2', 'use:3', 'repair', 'repair:2', 'repair:3', 'shop', 'shop:2', 'shop:3']);
    });

    it('should drop problematic OSM tags before translating TDS71 sports centre areas', function () {
        var data = areaXml({
            'leisure': 'sports_centre',
            'building': 'part',
            'demolished:building': 'yes',
            'government': 'administrative',
            'wall': 'wall',
            'proposed:building': 'yes',
            'police': 'yes'
        });

        assertForward(data, {
            'F_CODE': 'AL010',
            'FFN': '900',
            'FFN2': '912'
        });
        assertRoundTrip(data, {'leisure': 'sports_centre', 'government': 'administrative'}, ['building', 'demolished:building', 'wall', 'proposed:building', 'police', 'facility', 'use', 'use:2']);
    });

    it('should translate waterway=drystream to dry hydrologic persistence', function () {
        var data = lineXml({
            'waterway': 'drystream'
        });
        var tags = getTags(translateToTds(data), 'TDSv71');

        assert.strictEqual(tags['F_CODE'], 'BH140');
        assert.strictEqual(tags['ZI024_HYP'], '4');
        assert.strictEqual(tags['WCC'], '999');
        assert.strictEqual(tags['OTH'], '(WCC:drystream)');
    });

    it('should translate lighting masts to AL110 in both directions', function () {
        var data = pointXml({
            'man_made': 'mast',
            'tower:type': 'lighting'
        });

        var tags = getTags(translateToTds(data), 'TDSv71');
        assert.strictEqual(tags['F_CODE'], 'AL110');
        assert.strictEqual(tags['TOS'], '6');
        assert.strictEqual(tags['TTC'], undefined);
        assert.strictEqual(tags['OSMTAGS'], undefined);

        assertRoundTrip(data, {'man_made': 'mast', 'tower:type': 'lighting'}, ['tower:shape']);
    });

    it('should translate masts to AL241 in both directions', function () {
        var data = pointXml({'man_made': 'mast'});

        var tags = getTags(translateToTds(data), 'TDSv71');
        assert.strictEqual(tags['F_CODE'], 'AL241');
        assert.strictEqual(tags['TOS'], '6');
        assert.strictEqual(tags['TTC'], undefined);
        assert.strictEqual(tags['OSMTAGS'], undefined);

        assertRoundTrip(data, {'man_made': 'mast'}, ['tower:shape', 'tower:type']);
    });

    it('should translate observation masts to AL241 with TTC=2 in both directions', function () {
        var data = pointXml({
            'man_made': 'mast',
            'tower:type': 'observation'
        });

        var tags = getTags(translateToTds(data), 'TDSv71');
        assert.strictEqual(tags['F_CODE'], 'AL241');
        assert.strictEqual(tags['TOS'], '6');
        assert.strictEqual(tags['TTC'], '2');
        assert.strictEqual(tags['TTC2'], undefined);
        assert.strictEqual(tags['OSMTAGS'], undefined);

        assertRoundTrip(data, {'man_made': 'mast', 'tower:type': 'observation'}, ['tower:shape']);
    });

    it('should preserve communication mast translation behavior', function () {
        var data = pointXml({
            'man_made': 'mast',
            'tower:type': 'communication'
        });

        var tags = getTags(translateToTds(data), 'TDSv71');
        assert.strictEqual(tags['F_CODE'], 'AL241');
        assert.strictEqual(tags['TOS'], '6');
        assert.strictEqual(tags['TTC'], '20');

        assertRoundTrip(data, {'man_made': 'mast', 'tower:type': 'communication'}, ['tower:shape']);
    });

    it('should not preserve a translated petroleum well in OSMTAGS', function () {
        var data = pointXml({'man_made': 'petroleum_well'});
        var tags = getTags(translateToTds(data), 'TDSv71');

        assert.strictEqual(tags['F_CODE'], 'AA054');
        assert.strictEqual(tags['OSMTAGS'], undefined);
    });

    it('should translate a portal crane to AF040 with CRA=3', function () {
        var data = pointXml({
            'man_made': 'crane',
            'crane:type': 'portal_crane'
        });

        var tags = getTags(translateToTds(data), 'TDSv71');

        assert.strictEqual(tags['F_CODE'], 'AF040');
        assert.strictEqual(tags['CRA'], '3');
    });

    it('should translate a tower crane to AF040 with CRA=7', function () {
        var data = pointXml({
            'man_made': 'crane',
            'crane:type': 'tower_crane'
        });

        var tags = getTags(translateToTds(data), 'TDSv71');

        assert.strictEqual(tags['F_CODE'], 'AF040');
        assert.strictEqual(tags['CRA'], '7');
    });

    it('should translate an esker ridge line to DB100 in both directions', function () {
        var data = lineXml({
            'natural': 'ridge',
            'ridge': 'esker'
        });

        assertForward(data, {'F_CODE': 'DB100'});
        assertRoundTrip(data, {'natural': 'ridge', 'ridge': 'esker'}, ['landform']);
    });

    it('should translate an industrial mine area to AA010 in both directions', function () {
        var data = areaXml({
            'landuse': 'industrial',
            'industrial': 'mine'
        });

        assertForward(data, {'F_CODE': 'AA010'});
        assertRoundTrip(data, {'landuse': 'industrial', 'industrial': 'mine'}, []);
    });

    it('should translate a military range area to FA015 with FFN=835', function () {
        var data = areaXml({
            'landuse': 'military',
            'military': 'range'
        });

        assertForward(data, {'F_CODE': 'FA015', 'FFN': '835'});
        assertRoundTrip(data, {'landuse': 'military', 'military': 'range'}, ['use']);
    });

    it('should reject FA015 point geometry', function () {
        var data = pointXml({
            'landuse': 'military',
            'military': 'range'
        });
        var tags = getTags(translateToTds(data), 'TDSv71');
        var rejectedTags = JSON.parse(tags['tag1']);

        assert.strictEqual(tags['F_CODE'], undefined);
        assert.strictEqual(rejectedTags['o2s_reason'], 'Point geometry is not valid for FA015 (Firing Range)');
    });

    it('should translate a shooting ground area to FA015 with FFN=921 in both directions', function () {
        var data = areaXml({'leisure': 'shooting_ground'});

        assertForward(data, {'F_CODE': 'FA015', 'FFN': '921'});
        assertRoundTrip(data, {'leisure': 'shooting_ground'}, ['military', 'use']);
    });

    it('should not translate a shooting ground point to FA015', function () {
        var data = pointXml({'leisure': 'shooting_ground'});
        var tags = getTags(translateToTds(data), 'TDSv71');
        var rejectedTags = JSON.parse(tags['tag1']);

        assert.strictEqual(tags['F_CODE'], undefined);
        assert.strictEqual(rejectedTags['o2s_reason'], 'Unable to assign an F_CODE');
    });

    it('should translate gantry cranes to AL080 in both directions', function () {
        var data = pointXml({
            'man_made': 'crane',
            'crane:type': 'gantry'
        });

        assertForward(data, {'F_CODE': 'AL080'});
        assertRoundTrip(data, {'man_made': 'crane', 'crane:type': 'gantry'}, []);
    });

    it('should translate industrial oil to AA052 and retain the legacy hydrocarbons field tag', function () {
        var data = areaXml({
            'landuse': 'industrial',
            'industrial': 'oil'
        });
        assertForward(data, {'F_CODE': 'AA052'});
        assertRoundTrip(data, {'landuse': 'industrial', 'industrial': 'oil'}, []);

        assertForward(areaXml({'landuse': 'hydrocarbons_field'}), {'F_CODE': 'AA052'});
        assertForward(areaXml({
            'landuse': 'industrial',
            'industrial': 'hydrocarbons_field'
        }), {'F_CODE': 'AA052'});
    });

    it('should translate petroleum terminals to AM071 and retain tank farm support', function () {
        var data = areaXml({
            'landuse': 'industrial',
            'industrial': 'petroleum_terminal'
        });
        assertForward(data, {'F_CODE': 'AM071'});
        assertRoundTrip(data, {'landuse': 'industrial', 'industrial': 'petroleum_terminal'}, []);

        assertForward(areaXml({'landuse': 'tank_farm'}), {'F_CODE': 'AM071'});
    });

    it('should translate liquid bulk petroleum storage to AM075 and retain fuel storage support', function () {
        var data = areaXml({
            'landuse': 'industrial',
            'industrial': 'oil',
            'cargo': 'liquid_bulk'
        });
        assertForward(data, {'F_CODE': 'AM075'});
        assertRoundTrip(data, {
            'landuse': 'industrial',
            'industrial': 'oil',
            'cargo': 'liquid_bulk'
        }, []);

        assertForward(areaXml({'amenity': 'fuel_storage'}), {'F_CODE': 'AM075'});
    });

    it('should return both forest tags for non-line EC015 features', function () {
        var data = areaXml({'natural': 'wood'});

        assertForward(data, {'F_CODE': 'EC015'});
        assertRoundTrip(data, {'landuse': 'forest', 'natural': 'wood'}, []);
    });

    it('should retain the EC015 line to tree_row translation', function () {
        var data = lineXml({'natural': 'wood'});

        assertForward(data, {'F_CODE': 'EC015'});
        assertRoundTrip(data, {'natural': 'tree_row'}, ['landuse']);
    });

    it('should translate floodgates to BI044 with FCS=3 in both directions', function () {
        var data = lineXml({'waterway': 'floodgate'});

        assertForward(data, {'F_CODE': 'BI044', 'FCS': '3'});
        assertRoundTrip(data, {'waterway': 'floodgate'}, []);

        var seamark = lineXml({
            'seamark:type': 'gate',
            'seamark:gate:category': 'flood_barrage'
        });
        assertForward(seamark, {'F_CODE': 'BI044', 'FCS': '3'});
        assertRoundTrip(seamark, {'waterway': 'floodgate'}, []);

        assertForward(lineXml({'flood_control': 'yes'}), {'F_CODE': 'BI044'});
        assertForward(lineXml({
            'flood_control': 'yes',
            'flood_control:type': 'flood_gate'
        }), {'F_CODE': 'BI044', 'FCS': '3'});
    });

    it('should translate aquaculture fish farms to BH051 and retain maritime farm support', function () {
        var data = areaXml({
            'landuse': 'aquaculture',
            'aquaculture': 'fish'
        });
        assertForward(data, {'F_CODE': 'BH051'});
        assertRoundTrip(data, {'landuse': 'aquaculture', 'aquaculture': 'fish'}, []);

        assertForward(areaXml({'place': 'maritime_farm'}), {'F_CODE': 'BH051'});
    });

    it('should translate police ranges to FA015 with FFN=841 in both directions', function () {
        var data = areaXml({'police': 'range'});

        assertForward(data, {'F_CODE': 'FA015', 'FFN': '841'});
        assertRoundTrip(data, {'police': 'range'}, ['military', 'use']);
    });

    describe('castle, causeway, geothermal, dune, and structure pairings', function () {
        function pairing(tags, attrs, expectedOsm, geometries) {
            geometries.forEach(function (geometry) {
                var xmlFor = {Point: pointXml, Line: lineXml, Area: areaXml}[geometry];
                it('should translate ' + JSON.stringify(tags) + ' in both directions (' + geometry + ')', function () {
                    var data = xmlFor(tags);
                    assertForward(data, attrs);
                    assertRoundTrip(data, expectedOsm, []);

                    // Start with bare TDS attributes too: OSMTAGS must not be
                    // needed for the reverse translation to work.
                    var imported = translateFromTds(xmlFor(attrs));
                    var osmTags = getTags(imported, 'OSM');
                    Object.keys(expectedOsm).forEach(function (key) {
                        assert.strictEqual(osmTags[key], expectedOsm[key], key);
                    });
                    assertForward(imported, attrs);
                });
            });
        }

        var castle = {'historic': 'castle', 'castle_type': 'fortification'};
        pairing(castle, {'F_CODE': 'AL376'}, castle, ['Point', 'Area']);
        var causeway = {'man_made': 'causeway', 'embankment': 'yes'};
        pairing(causeway, {'F_CODE': 'AQ063'}, causeway, ['Line', 'Area']);
        pairing({'man_made': 'embankment'}, {'F_CODE': 'AQ063'}, causeway, ['Line', 'Area']);

        [pointXml, areaXml].forEach(function (xmlFor) {
            it('should ignore GOT=999 on import and retain the generic geothermal outlet', function () {
                var tags = getTags(translateFromTds(xmlFor({
                    'F_CODE': 'DB115', 'GOT': '999', 'ZI005_FNA': 'Test outlet'
                })), 'OSM');
                assert.strictEqual(tags.natural, 'geothermal_outlet');
                assert.strictEqual(tags.name, 'Test outlet');
                assert.strictEqual(tags.GOT, undefined);
                assert.strictEqual(tags['raw:GOT'], undefined);
                assert.strictEqual(tags.water_characteristic, undefined);
            });
        });

        [
            ['fissure', '1'], ['fumarole', '2'], ['hot_spring', '3'], ['geyser', '5'],
            ['sulphur_spring', '4']
        ].forEach(function (row) {
            var expected = {'natural': row[0]};
            if (row[1] == '4') expected.natural = 'hot_spring';
            if (row[1] == '4') expected.water_characteristic = 'sulfurous';
            pairing({'natural': row[0]}, {'F_CODE': 'DB115', 'GOT': row[1]}, expected, ['Point', 'Area']);
        });
        pairing({'natural': 'hot_spring', 'water_characteristic': 'sulfurous'},
            {'F_CODE': 'DB115', 'GOT': '4'},
            {'natural': 'hot_spring', 'water_characteristic': 'sulfurous'}, ['Point', 'Area']);

        [pointXml, areaXml].forEach(function (xmlFor) {
            it('should not translate the misspelled natural=hotspring to DB115', function () {
                var tags = getTags(translateToTds(xmlFor({'natural': 'hotspring'})), 'TDSv71');
                assert.strictEqual(tags.F_CODE, undefined);
            });
        });

        [
            ['crescent', '1'], ['dome', '2'], ['transverse', '3'], ['linear', '4'],
            ['parabolic', '5'], ['ripple', '6'], ['star', '7'],
            ['dome_and_transverse', '8'], ['other', '999']
        ].forEach(function (row) {
            var tags = {'natural': 'dune', 'dune:type': row[0]};
            pairing(tags, {'F_CODE': 'DB170', 'SDT': row[1]}, tags, ['Area']);
        });

        [
            [{'landuse': 'aeration', 'basin': 'aeration'}, 'AB040', ['Area']],
            [{'attraction': 'amusement_ride'}, 'AK020', ['Point', 'Line', 'Area']],
            [{'man_made': 'observatory'}, 'AL142', ['Point', 'Area']],
            [{'seamark:type': 'gate'}, 'BI045', ['Point', 'Line']],
            [{'bridge:support': 'pylon'}, 'AQ055', ['Point']],
            [{'natural': 'scrub'}, 'EB070', ['Area']],
            [{'building:part': 'yes'}, 'AL018', ['Point', 'Line', 'Area']]
        ].forEach(function (row) {
            pairing(row[0], {'F_CODE': row[1]}, row[0], row[2]);
        });

        pairing({'building': 'yes', 'building:part': 'yes'}, {'F_CODE': 'AL018'},
            {'building:part': 'yes'}, ['Point', 'Line', 'Area']);

        it('should retain the exclusion of other building:part values', function () {
            var tags = getTags(translateToTds(pointXml({'building:part': 'roof'})), 'TDSv71');
            assert.strictEqual(tags.F_CODE, undefined);
            assert.strictEqual(tags['building:part'], 'roof');
        });

        it('should consume building:part=yes without saving it in OSMTAGS', function () {
            var tags = getTags(translateToTds(pointXml({'building:part': 'yes'})), 'TDSv71');
            assert.strictEqual(tags.F_CODE, 'AL018');
            assert.strictEqual(tags.OSMTAGS, undefined);
        });

        it('should retain neighbouring and legacy feature-code mappings', function () {
            [
                [{'historic': 'castle'}, 'AL375'],
                [{'historic': 'castle', 'castle_type': 'stately'}, 'AL375'],
                [{'historic': 'archaeological_site'}, 'AL012'],
                [{'historic': 'castle_complex'}, 'AL376'],
                [{'landuse': 'observatory'}, 'AL142'],
                [{'landuse': 'aeration_basin'}, 'AB040'],
                [{'tourism': 'theme_park_attraction'}, 'AK020'],
                [{'natural': 'brush'}, 'EB070'],
                [{'natural': 'heath'}, 'EB070'],
                [{'natural': 'dune'}, 'DB170'],
                [{'building': 'yes'}, 'AL013'],
                [{'building:superstructure': 'yes'}, 'AL018'],
                [{'embankment': 'yes'}, 'DB090'],
                [{'man_made': 'dyke'}, 'DB090']
            ].forEach(function (row) {
                assertForward(areaXml(row[0]), {'F_CODE': row[1]});
            });
            assertForward(pointXml({'bridge:pylon': 'yes'}), {'F_CODE': 'AQ055'});
            assertForward(lineXml({'man_made': 'basin_gate'}), {'F_CODE': 'BI045'});
        });

        it('should retain the minaret interpretation of AL018 with BSU=5', function () {
            var data = pointXml({'man_made': 'tower', 'tower:type': 'minaret'});
            assertForward(data, {'F_CODE': 'AL018', 'BSU': '5'});
            assertRoundTrip(data, {'man_made': 'tower', 'tower:type': 'minaret'}, ['building:part']);
            var imported = getTags(translateFromTds(pointXml({'F_CODE': 'AL018', 'BSU': '5'})), 'OSM');
            assert.strictEqual(imported['tower:type'], 'minaret');
            assert.strictEqual(imported['building:part'], undefined);
        });

        it('should retain specific amusement-ride types', function () {
            var imported = translateFromTds(pointXml({'F_CODE': 'AK020', 'AMA': '2'}));
            var tags = getTags(imported, 'OSM');
            assert.strictEqual(tags.attraction, 'ferris_wheel');
            assert.strictEqual(tags.tourism, 'theme_park_attraction');
            assertForward(imported, {'F_CODE': 'AK020', 'AMA': '2'});
        });

        it('should preserve feature codes assigned by more specific tag combinations', function () {
            assertForward(pointXml({'man_made': 'observatory', 'building': 'commercial'}),
                {'F_CODE': 'AL013', 'FFN': '440'});
            assertForward(pointXml({'man_made': 'tower', 'tower:type': 'minaret', 'bridge:support': 'pylon'}),
                {'F_CODE': 'AL018', 'BSU': '5'});
            assertForward(pointXml({'man_made': 'mast', 'natural': 'scrub'}),
                {'F_CODE': 'AL241', 'TOS': '6'});
        });

        it('should retain destroyed condition on fortified castles', function () {
            assertForward(areaXml({'historic': 'castle', 'castle_type': 'fortification', 'ruins': 'yes'}),
                {'F_CODE': 'AL376', 'PCF': '6'});
        });

        it('should keep the flood-barrage exception ahead of the generic seamark gate rule', function () {
            assertForward(lineXml({'seamark:type': 'gate', 'seamark:gate:category': 'flood_barrage'}),
                {'F_CODE': 'BI044', 'FCS': '3'});
        });
    });

    describe('2026-10-28 cableway, storage, and geometry updates', function () {
        function pairing(tags, attrs, geometries, expectedOsm, removedTags) {
            expectedOsm = expectedOsm || tags;
            removedTags = removedTags || [];
            geometries.forEach(function (geometry) {
                var xmlFor = {Point: pointXml, Line: lineXml, Area: areaXml}[geometry];
                it('should translate ' + JSON.stringify(tags) + ' in both directions (' + geometry + ')', function () {
                    var data = xmlFor(tags);
                    assertForward(data, attrs);
                    assertRoundTrip(data, expectedOsm, removedTags);
                    var imported = translateFromTds(xmlFor(attrs));
                    var osmTags = getTags(imported, 'OSM');
                    Object.keys(expectedOsm).forEach(function (key) {
                        assert.strictEqual(osmTags[key], expectedOsm[key], key);
                    });
                    removedTags.forEach(function (key) {
                        assert.strictEqual(osmTags[key], undefined, key);
                    });
                    assertForward(imported, attrs);
                });
            });
        }

        [['gondola', '6'], ['chair_lift', '2'], ['cable_car', '5'],
            ['t-bar', '7'], ['goods', '9'], ['other', '999'], ['drag_lift', '999'],
            ['zip_line', '999'], ['pylon', '999'], ['station', '999']].forEach(function (row) {
            pairing({'aerialway': row[0]}, {'F_CODE': 'AT041', 'CAT': row[1]}, ['Line'],
                {'aerialway': row[1] == '999' ? 'other' : row[0]}, ['cableway', 'cableway:type']);
        });

        pairing({'man_made': 'cairn', 'historic': 'archaeological_site'}, {'F_CODE': 'AL025'}, ['Point']);
        pairing({'man_made': 'cairn'}, {'F_CODE': 'AL025'}, ['Point'],
            {'man_made': 'cairn', 'historic': 'archaeological_site'});
        pairing({'landuse': 'farmland', 'crop': 'sugarcane'}, {'F_CODE': 'EC010'}, ['Area'],
            undefined, ['natural']);
        pairing({'tourism': 'caravan_site'}, {'F_CODE': 'AI020'}, ['Area']);
        pairing({'man_made': 'tank', 'content': 'water'}, {'F_CODE': 'BI010'}, ['Point'],
            undefined, ['product']);
        pairing({'waterway': 'dam'}, {'F_CODE': 'BI020'}, ['Area']);
        pairing({'barrier': 'berm'}, {'F_CODE': 'GB050'}, ['Line'], undefined, ['military']);
        pairing({'building': 'silo', 'content': 'grain'}, {'F_CODE': 'AM030'}, ['Point', 'Area'],
            undefined, ['man_made', 'product']);
        pairing({'man_made': 'silo', 'content': 'grain'}, {'F_CODE': 'AM020'}, ['Point', 'Area'],
            undefined, ['building', 'product']);
        pairing({'building': 'apartments'},
            {'F_CODE': 'AL013', 'FFN': '550', 'FFN2': '549', 'FFN3': '563'}, ['Point', 'Area'],
            undefined, ['use', 'use:2', 'use:3', 'note:oth']);
        pairing({'military': 'bunker'}, {'F_CODE': 'AH055'}, ['Point', 'Area'],
            {'building': 'bunker'}, ['military']);
        pairing({'building': 'bunker'}, {'F_CODE': 'AH055'}, ['Point', 'Area'],
            {'building': 'bunker'}, ['military']);
        pairing({'military': 'bunker', 'building': 'bunker'}, {'F_CODE': 'AH055'}, ['Point', 'Area'],
            {'building': 'bunker'}, ['military']);

        [
            [{'tourism': 'caravan_site'}, ['Point']],
            [{'waterway': 'dam'}, ['Point', 'Line']],
            [{'building': 'ship'}, ['Point', 'Line', 'Area']],
            [{'historic': 'ship'}, ['Point', 'Line', 'Area']],
            [{'building': 'ship', 'tourism': 'museum'}, ['Point', 'Line', 'Area']],
            [{'historic': 'ship', 'building': 'commercial'}, ['Point', 'Line', 'Area']],
            [{'historic': 'ship', 'waterway': 'dam'}, ['Area']]
        ].forEach(function (row) {
            row[1].forEach(function (geometry) {
                var xmlFor = {Point: pointXml, Line: lineXml, Area: areaXml}[geometry];
                it('should deny ' + JSON.stringify(row[0]) + ' (' + geometry + ')', function () {
                    var tags = getTags(translateToTds(xmlFor(row[0])), 'TDSv71');
                    assert.strictEqual(tags.F_CODE, undefined);
                    var rejected = JSON.parse(tags.tag1);
                    Object.keys(row[0]).forEach(function (key) {
                        assert.strictEqual(rejected[key], row[0][key], key);
                    });
                    assert.strictEqual(rejected.o2s_reason, 'Unable to assign an F_CODE');
                });
            });
        });

        it('should normalize existing aliases to the requested imports on round trips', function () {
            [
                [pointXml, {'man_made': 'cistern'}, {'F_CODE': 'BI010'},
                    {'man_made': 'tank', 'content': 'water'}, []],
                [pointXml, {'man_made': 'grain_elevator'}, {'F_CODE': 'AM030'},
                    {'building': 'silo', 'content': 'grain'}, ['man_made']],
                [areaXml, {'natural': 'cane'}, {'F_CODE': 'EC010'},
                    {'landuse': 'farmland', 'crop': 'sugarcane'}, ['natural']],
                [lineXml, {'military': 'revetment'}, {'F_CODE': 'GB050'},
                    {'barrier': 'berm'}, ['military']]
            ].forEach(function (row) {
                var data = row[0](row[1]);
                assertForward(data, row[2]);
                assert.strictEqual(getTags(translateToTds(data), 'TDSv71').OSMTAGS, undefined);
                assertRoundTrip(data, row[3], row[4]);
            });
        });

        it('should retain other farmland, tank, barrier, building, and bunker pairings', function () {
            assertForward(areaXml({'landuse': 'farmland', 'crop': 'wheat'}), {'F_CODE': 'EA010'});
            assertForward(pointXml({'man_made': 'storage_tank', 'content': 'water'}), {'F_CODE': 'AM070'});
            assertForward(pointXml({'barrier': 'gate'}), {'F_CODE': 'AP040'});
            assertForward(pointXml({'building': 'house'}), {'F_CODE': 'AL013', 'FFN': '563'});
            assertForward(pointXml({'military': 'bunker', 'bunker_type': 'munitions'}),
                {'F_CODE': 'AM060', 'PPO': '3'});
            assertForward(areaXml({'aerialway': 'gondola', 'building': 'commercial'}),
                {'F_CODE': 'AL013', 'FFN': '440'});
            assertForward(pointXml({'tourism': 'caravan_site', 'building': 'commercial'}),
                {'F_CODE': 'AL013', 'FFN': '440'});
            assertForward(lineXml({'waterway': 'dam', 'man_made': 'tower', 'tower:type': 'minaret'}),
                {'F_CODE': 'AL018', 'BSU': '5'});
        });

        it('should retain unrequested legacy cableway types', function () {
            ['3', '8'].forEach(function (cat) {
                var imported = translateFromTds(lineXml({'F_CODE': 'AT041', 'CAT': cat}));
                var tags = getTags(imported, 'OSM');
                assert.strictEqual(tags.aerialway, undefined);
                assert.strictEqual(tags.cableway, 'yes');
                assertForward(imported, {'F_CODE': 'AT041', 'CAT': cat});
            });
        });

        it('should normalize existing cableway tags according to CAT on round trips', function () {
            [['chair-lift', '2', 'chair_lift'], ['aerial_tramway', '5', 'cable_car'],
                ['gondola_lift', '6', 'gondola'], ['t-bar_lift', '7', 't-bar'],
                ['material_tramway', '9', 'goods'], ['other', '999', 'other']].forEach(function (row) {
                var data = lineXml({'cableway': 'yes', 'cableway:type': row[0]});
                assertForward(data, {'F_CODE': 'AT041', 'CAT': row[1]});
                assert.strictEqual(getTags(translateToTds(data), 'TDSv71').OSMTAGS, undefined);
                assertRoundTrip(data, {'aerialway': row[2]}, ['cableway', 'cableway:type']);
            });
        });

        it('should derive cairn history from AL025 rather than preserved tags', function () {
            var tags = getTags(translateFromTds(pointXml({
                'F_CODE': 'AL025', 'OSMTAGS': '{&quot;historic&quot;:&quot;memorial&quot;}'
            })), 'OSM');
            assert.strictEqual(tags.man_made, 'cairn');
            assert.strictEqual(tags.historic, 'archaeological_site');
        });

        it('should keep only building=bunker when conflicting bunker tags are preserved', function () {
            var tags = getTags(translateFromTds(pointXml({
                'F_CODE': 'AH055', 'FZR': '1', 'OSMTAGS': '{&quot;building&quot;:&quot;bunker&quot;}'
            })), 'OSM');
            assert.strictEqual(tags.building, 'bunker');
            assert.strictEqual(tags.military, undefined);
        });

        it('should retain the AH055 building fallback without duplicating bunker tags', function () {
            var fs = require('fs');
            var vm = require('vm');
            var context = {};
            vm.runInNewContext(fs.readFileSync(__dirname + '/../tds71.js', 'utf8'), context);
            // Exercise the fallback independently of the earlier FCODE lookup.
            context.tds71.osmPostRules = [];
            [
                [{}, 'bunker', undefined],
                [{'military': 'bunker'}, 'bunker', undefined],
                [{'building': 'bunker', 'military': 'bunker'}, 'bunker', undefined],
                [{'military': 'command'}, 'bunker', undefined],
                [{'building': 'warehouse'}, 'bunker', undefined]
            ].forEach(function (row) {
                var tags = row[0];
                context.tds71.applyToOsmPostProcessing({'F_CODE': 'AH055'}, tags, '', 'Point');
                assert.strictEqual(tags.building, row[1]);
                assert.strictEqual(tags.military, row[2]);
            });
        });

        [
            [pointXml, {'F_CODE': 'AL025'}, {'man_made': 'tower', 'historic': 'memorial'}],
            [lineXml, {'F_CODE': 'AT041', 'CAT': '6'},
                {'aerialway': 'zip_line', 'cableway': 'yes', 'cableway:type': 'ski_tow'}],
            [lineXml, {'F_CODE': 'AT041', 'CAT': '999'}, {'aerialway': 'drag_lift'}],
            [pointXml, {'F_CODE': 'BI010'}, {'man_made': 'cistern', 'content': 'oil', 'product': 'oil'}],
            [pointXml, {'F_CODE': 'AM020'},
                {'man_made': 'grain_elevator', 'building': 'silo', 'content': 'cement', 'product': 'cement'}],
            [pointXml, {'F_CODE': 'AM030'},
                {'man_made': 'grain_elevator', 'building': 'warehouse', 'content': 'cement', 'product': 'cement'}],
            [areaXml, {'F_CODE': 'EC010'}, {'natural': 'cane', 'landuse': 'forest', 'crop': 'wheat'}],
            [lineXml, {'F_CODE': 'GB050'}, {'military': 'revetment', 'barrier': 'fence'}],
            [pointXml, {'F_CODE': 'AH055', 'FZR': '1'}, {'building': 'warehouse', 'military': 'command'}],
            [pointXml, {'F_CODE': 'AL013', 'FFN': '550', 'FFN2': '549', 'FFN3': '563'},
                {'building': 'house', 'use': 'retail', 'use:2': 'commercial', 'use:3': 'industrial'}]
        ].forEach(function (row) {
            it('should import ' + JSON.stringify(row[1]) + ' identically with or without conflicting OSMTAGS', function () {
                var attrs = Object.assign({}, row[1]);
                var plain = getTags(translateFromTds(row[0](attrs)), 'OSM');
                attrs.OSMTAGS = JSON.stringify(row[2]).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
                var preserved = getTags(translateFromTds(row[0](attrs)), 'OSM');
                assert.deepStrictEqual(preserved, plain);
                assertForward(translateFromTds(row[0](attrs)), row[1]);
            });
        });
    });

    describe('2026-11-06 railway, brownfield, construction, and beach updates', function () {
        [
            [lineXml, {'railway': 'razed'}, {'F_CODE': 'AN010', 'PCF': '5'}, []],
            [areaXml, {'landuse': 'brownfield'}, {'F_CODE': 'DA010'}, ['geological', 'natural']],
            [areaXml, {'natural': 'beach'}, {'F_CODE': 'DA010', 'TSM': '13', 'SRD': '1'},
                ['geological', 'landuse']],
            [areaXml, {'leisure': 'beach_resort'},
                {'F_CODE': 'AL010', 'FFN': '550', 'FFN2': '548', 'FFN3': '552'},
                ['facility', 'tourism', 'use', 'use:2']]
        ].forEach(function (row) {
            it('should translate ' + JSON.stringify(row[1]) + ' both ways without preserved tags', function () {
                var data = row[0](row[1]);
                assertForward(data, row[2]);
                assert.strictEqual(getTags(translateToTds(data), 'TDSv71').OSMTAGS, undefined);
                assertRoundTrip(data, row[1], row[3]);

                // Start from TDS attributes alone, not from an OSM round trip.
                var imported = translateFromTds(row[0](row[2]));
                var tags = getTags(imported, 'OSM');
                Object.keys(row[1]).forEach(function (key) {
                    assert.strictEqual(tags[key], row[1][key], key);
                });
                row[3].forEach(function (key) {
                    assert.strictEqual(tags[key], undefined, key);
                });
                assertForward(imported, row[2]);
            });

            it('should derive ' + JSON.stringify(row[1]) + ' from TDS despite conflicting preserved tags', function () {
                var plain = getTags(translateFromTds(row[0](row[2])), 'OSM');
                var attrs = Object.assign({}, row[2]);
                var conflicting = Object.assign({}, row[1]);
                Object.keys(conflicting).forEach(function (key) {
                    conflicting[key] = 'incorrect';
                });
                attrs.OSMTAGS = JSON.stringify(conflicting).replace(/"/g, '&quot;');
                assert.deepStrictEqual(getTags(translateFromTds(row[0](attrs)), 'OSM'), plain);
            });
        });

        it('should retain condition=dismantled alongside railway=razed', function () {
            var attrs = {'F_CODE': 'AN010', 'PCF': '5'};
            var imported = translateFromTds(lineXml(attrs));
            assert.strictEqual(getTags(imported, 'OSM').condition, 'dismantled');
            assertForward(imported, attrs);
            assertRoundTrip(lineXml({'railway': 'razed'}),
                {'railway': 'razed', 'condition': 'dismantled'}, []);
        });

        [pointXml, lineXml, areaXml].forEach(function (xmlFor, index) {
            it('should not assign an FCODE for landuse=construction (' + ['Point', 'Line', 'Area'][index] + ')', function () {
                var tags = getTags(translateToTds(xmlFor({'landuse': 'construction'})), 'TDSv71');
                assert.strictEqual(tags.F_CODE, undefined);
                var rejected = JSON.parse(tags.tag1);
                assert.strictEqual(rejected.landuse, 'construction');
                assert.strictEqual(rejected.o2s_reason, 'Unable to assign an F_CODE');
            });
        });

        it('should keep other feature mappings alongside landuse=construction', function () {
            assertForward(areaXml({'building': 'commercial', 'landuse': 'construction'}),
                {'F_CODE': 'AL013', 'FFN': '440'});
            assertForward(lineXml({'highway': 'primary', 'landuse': 'construction'}),
                {'F_CODE': 'AP030'});
        });

        it('should retain other railway conditions and built-up areas', function () {
            assertForward(lineXml({'railway': 'rail'}), {'F_CODE': 'AN010'});
            assertForward(lineXml({'railway': 'abandoned'}), {'F_CODE': 'AN010', 'PCF': '3'});
            assertForward(areaXml({'landuse': 'built_up_area'}), {'F_CODE': 'AL020'});
            var tags = getTags(translateFromTds(lineXml({'F_CODE': 'AN010', 'PCF': '3'})), 'OSM');
            assert.strictEqual(tags.railway, 'rail');
            assert.strictEqual(tags.condition, 'abandoned');
            tags = getTags(translateFromTds(areaXml({'F_CODE': 'AL020', 'PCF': '1'})), 'OSM');
            assert.strictEqual(tags.landuse, 'built_up_area');
            assert.strictEqual(tags.condition, 'construction');
        });

        it('should not treat other soil surface regions as beaches or bare brownfields', function () {
            [
                {'F_CODE': 'DA010', 'TSM': '13'},
                {'F_CODE': 'DA010', 'SRD': '2'},
                {'F_CODE': 'DA010', 'SWC': '1'}
            ].forEach(function (attrs) {
                var tags = getTags(translateFromTds(areaXml(attrs)), 'OSM');
                assert.strictEqual(tags.geological, 'soil_surface_region');
                assert.strictEqual(tags.natural, undefined);
                assert.strictEqual(tags.landuse, undefined);
            });
            assertForward(areaXml({'natural': 'sand'}), {'F_CODE': 'DA010', 'TSM': '13'});
            assertForward(areaXml({'natural': 'desert'}), {'F_CODE': 'DA010', 'SWC': '1'});
        });

        it('should not import incomplete resort FFNs as beach resorts', function () {
            [
                {'F_CODE': 'AL010', 'FFN': '550', 'FFN2': '548'},
                {'F_CODE': 'AL010', 'FFN': '550', 'FFN2': '551'}
            ].forEach(function (attrs) {
                var tags = getTags(translateFromTds(areaXml(attrs)), 'OSM');
                assert.strictEqual(tags.leisure, undefined);
            });
        });
    });

    describe('golf course geometry', function () {
        [pointXml, lineXml].forEach(function (xmlFor, index) {
            var geometry = ['Point', 'Line'][index];
            it('should reject non-area golf courses (' + geometry + ')', function () {
                var tags = getTags(translateToTds(xmlFor({'leisure': 'golf_course'})), 'TDSv71');
                assert.strictEqual(tags.F_CODE, undefined);
                var rejected = JSON.parse(tags.tag1);
                assert.strictEqual(rejected.leisure, 'golf_course');
                assert.strictEqual(rejected.o2s_reason, 'Unable to assign an F_CODE');
            });
        });

        it('should retain area golf courses in both directions', function () {
            var data = areaXml({'leisure': 'golf_course'});
            assertForward(data, {'F_CODE': 'AK100'});
            assertRoundTrip(data, {'leisure': 'golf_course'}, []);
            var imported = translateFromTds(areaXml({'F_CODE': 'AK100'}));
            assert.strictEqual(getTags(imported, 'OSM').leisure, 'golf_course');
            assertForward(imported, {'F_CODE': 'AK100'});
        });

        it('should retain golf driving ranges', function () {
            var tags = {'leisure': 'golf_course', 'golf': 'driving_range'};
            assertForward(areaXml(tags), {'F_CODE': 'AK101'});
            var rejected = getTags(translateToTds(pointXml(tags)), 'TDSv71');
            assert.strictEqual(JSON.parse(rejected.tag1).o2s_reason,
                'Point geometry is not valid for AK101 (Golf Driving Range)');
        });

        it('should not reject a different feature code alongside golf course tags', function () {
            assertForward(pointXml({'building': 'commercial', 'leisure': 'golf_course'}),
                {'F_CODE': 'AL013', 'FFN': '440'});
        });
    });

});
