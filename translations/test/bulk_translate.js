var assert = require('assert'),
    http = require('http'),
    xml2js = require('xml2js'),
    fs = require('fs'),
    httpMocks = require('node-mocks-http'),
    osmtogeojson = require('osmtogeojson'),
    DOMParser = new require('@xmldom/xmldom').DOMParser
    parser = new DOMParser();

var server = require('../TranslationServer.js');

function getWayTags(xml, id) {
    var way = Array.from(xml.getElementsByTagName('way')).find(function (way) {
        return way.getAttribute('id') === id;
    });
    assert.ok(way, 'Expected way ' + id + ' in the response');
    return Object.fromEntries(Array.from(way.getElementsByTagName('tag'), function (tag) {
        return [tag.getAttribute('k'), tag.getAttribute('v')];
    }));
}

describe('TranslationServer', function () {
    this.timeout(5000);


    it('should translate a mixture of valid and invalid tags from osm -> tdsv61', function() {

        var data = '<osm version="0.6" upload="true" generator="hootenanny">\
                        <way id="-19" action="modify" visible="true">\
                            <nd ref="-10" /><nd ref="-11" /><nd ref="-12" /><nd ref="-13" /><nd ref="-10" />\
                            <tag k="building" v="yes"/>\
                        </way>\
                        <way id="-20" action="modify" visible="true">\
                            <nd ref="-3" /><nd ref="-4" /><nd ref="-5" /><nd ref="-6" /><nd ref="-3" />\
                            <tag k="use" v="residential"/>\
                        </way>\
                    </osm>';

        var osm_xml = server.handleInputs({
            osm: data,
            method: 'POST',
            translation: 'TDSv61',
            path: '/translateTo'
        });

        // console.log(osm_xml);

        var xml = parser.parseFromString(osm_xml);

        assert.equal(xml.getElementsByTagName("osm")[0].getAttribute("schema"), "TDSv61");
        assert.strictEqual(getWayTags(xml, '-19').F_CODE, 'AL013');
        var rejected = getWayTags(xml, '-20');
        assert.strictEqual(rejected.F_CODE, undefined);
        assert.deepStrictEqual(JSON.parse(rejected.tag1), {
            use: 'residential',
            o2s_reason: 'Unable to assign an F_CODE'
        });

    });

    it('should translate another mixture of valid and invalid tags from osm -> tdsv61', function() {

        var data = '<osm version="0.6" upload="true" generator="hootenanny">\
                        <way id="-19" action="modify" visible="true">\
                            <nd ref="-10" /> <nd ref="-11" /><nd ref="-12" /><nd ref="-13" /><nd ref="-10" />\
                            <tag k="use" v="residential"/>\
                        </way>\
                        <way id="-20" action="modify" visible="true">\
                            <nd ref="-3" /><nd ref="-4" /><nd ref="-5" /><nd ref="-6" /><nd ref="-3" />\
                            <tag k="building" v="yes"/>\
                        </way>\
                    </osm>';

        var osm_xml = server.handleInputs({
            osm: data,
            method: 'POST',
            translation: 'TDSv61',
            path: '/translateTo'
        });

        // console.log(osm_xml);

        var xml = parser.parseFromString(osm_xml);

        assert.equal(xml.getElementsByTagName("osm")[0].getAttribute("schema"), "TDSv61");
        assert.strictEqual(getWayTags(xml, '-20').F_CODE, 'AL013');
        var rejected = getWayTags(xml, '-19');
        assert.strictEqual(rejected.F_CODE, undefined);
        assert.deepStrictEqual(JSON.parse(rejected.tag1), {
            use: 'residential',
            o2s_reason: 'Unable to assign an F_CODE'
        });

    });

    it('should translate error from tdsv61 -> osm', function() {

        var data = '<osm version="0.6" upload="true" generator="hootenanny">\
                        <way id="-19" action="modify" visible="true">\
                            <nd ref="-10" /><nd ref="-11" /><nd ref="-12" /><nd ref="-13" /><nd ref="-10" />\
                            <tag k="error" v="No Valid Feature Code"/>\
                        </way>\
                        <way id="-20" action="modify" visible="true">\
                            <nd ref="-3" /><nd ref="-4" /><nd ref="-5" /><nd ref="-6" /><nd ref="-3" />\
                            <tag k="tag1" v="{\'use\':\'residential\'}"/>\
                        </way>\
                    </osm>';

        var osm_xml = server.handleInputs({
            osm: data,
            method: 'POST',
            translation: 'TDSv61',
            path: '/translateFrom'
        });

        // console.log(osm_xml);

        var xml = parser.parseFromString(osm_xml);

        assert.equal(xml.getElementsByTagName("osm")[0].getAttribute("schema"), "OSM");
        assert.strictEqual(getWayTags(xml, '-20').tag1, "{'use':'residential'}");
        assert.strictEqual(getWayTags(xml, '-19').error, 'No Valid Feature Code');

    });

});
