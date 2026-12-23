define([
    'backbone',
    'hbs!tmpl/shell-tmpl',
    ],

    function(Backbone, ShellTmpl) {

        var application = {

            initialize: function() {
                var shellTemplate = ShellTmpl;

                var JN = new Backbone.Marionette.Application();

                JN.addRegions({
                    header: '#top-bar',
                    content: '#reg-content',
                    footer: '#reg-footer',
                    modal: '#reg-modal',
                    menu: '#menu'
                });

                JN.views = {};

                JN.addInitializer(function () {
                    document.body.innerHTML = shellTemplate();

                    // A stray '%' in a mangled link cannot be decoded, and
                    // Backbone would stop there, before the synth is on
                    // screen: play the default patch instead
                    try {
                        decodeURIComponent(window.location.hash);
                    } catch(e) {
                        window.history.replaceState(null, '', window.location.pathname + window.location.search);
                    }

                    Backbone.history.start();
                });

                return JN;
            }
        };

        return application.initialize();
    }
);
