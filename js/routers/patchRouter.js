define(['backbone', 'backbone.marionette'],

    function(Backbone) {

        return Backbone.Marionette.AppRouter.extend({

            routes: {
                'patch/:patchName': 'restorePatch'
            },

            // param is null when the link has a name and no parameters. The
            // name comes decoded: decoding it again would choke on '50%'.
            restorePatch: function(patchName, param) {
                const attributes = param ? param.split('?') : [];
                
                Backbone.Wreqr.radio.channel('patch').vent.trigger('load', attributes);
                Backbone.Wreqr.radio.channel('patch').vent.trigger('setName', patchName);
            }
        });
    });
