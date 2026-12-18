var assert = require('assert'),
    osmtogeojson = require('osmtogeojson'),
    DOMParser = new require('@xmldom/xmldom').DOMParser,
    parser = new DOMParser();

var server = require('../TranslationServer.js');

function translateRailway(gauge, schema, onBridge) {
    var railway = '<osm version="0.6" upload="true" generator="hootenanny">\
        <node id="-10" lat="0.68307256979" lon="18.45073925651" />\
        <node id="-11" lat="0.68341620728" lon="18.45091527847" />\
        <way id="-19">\
            <nd ref="-10" />\
            <nd ref="-11" />\
            <tag k="railway" v="rail"/>\
            <tag k="gauge" v="' + gauge + '"/>' +
            (onBridge ? '<tag k="bridge" v="yes"/>' : '') +
        '</way></osm>';

    var translated = server.handleInputs({osm: railway, method: 'POST', translation: schema, path: '/translateTo'});
    var xml = parser.parseFromString(translated);
    assert.strictEqual(xml.getElementsByTagName('osm')[0].getAttribute('schema'), schema);
    return osmtogeojson(xml).features[0].properties;
}

describe('Railway Gauge', function () {
    var schemas = [
        'TDSv71',
        'TDSv70',
        'TDSv61',
        'TDSv40',
        'MGCP',
        'GGDMv30'
    ];

    var gauges = ['standard', '1435'];

    schemas.forEach(schema => {
        gauges.forEach(gauge => {
            it('should translate "' + gauge + '" gauge value to ' + schema, function () {
                var fcode = schema === 'MGCP' ? 'FCODE' : 'F_CODE';
                var gaugeWidth = schema === 'MGCP' ? 'GAW' : 'ZI017_GAW';
                var tags = translateRailway(gauge, schema, false);
                assert.strictEqual(tags[fcode], 'AN010');
                assert.strictEqual(tags[gaugeWidth], '1.435');

                // The XML endpoint keeps the first translated feature of a split railway and bridge.
                var bridgeCode = translateRailway(gauge, schema, true)[fcode];
                assert.ok(['AN010', 'AQ040'].includes(bridgeCode), 'Expected a railway or bridge feature');
            });
        });
    });
});
