// Most views call Marionette.* (or Backbone.Marionette.*) while their module
// is being defined, yet list only 'backbone' as a dependency. RequireJS runs a
// module as soon as its own dependencies are in, so whenever the local
// templates arrive before Marionette does, a view runs first and
// the page dies with "Marionette is not defined". Loading Marionette on its
// own first guarantees the globals exist before any view is even requested.
require(['backbone', 'backbone.marionette'], function() {
require([
    'backbone',
    'backbone.marionette',
    'application',
    'routers', // Do not remove. This is required as a dependency. Routers must be loaded prior to App.start();
    'views/layout/junoLayout',
    'views/item/headerItemView',
    'views/item/unsupportedItemView',
    'views/item/clickMenuItemView'
],

    function (Backbone, Marionette, App, Routers, JunoLayout, HeaderItemView, UnsupportedItemView, ClickMenuItemView) {
        
        try {
            window.AudioContext = window.AudioContext || window.webkitAudioContext;
            App.context = new AudioContext();
        }
        catch(e) {
            console.error(e);
            var notice = document.createElement('p');
            notice.setAttribute('role', 'alert');
            notice.textContent = 'This browser cannot play 106.js: it does not support the Web Audio API.';
            document.body.appendChild(notice);
            return;
        }
        
        
        // Pulse oscillator from Andy Harman
        // https://github.com/pendragon-andyh/WebAudio-PulseOscillator
        var pulseCurve = new Float32Array(256);
        for(var i = 0; i < 128; i++) {
            pulseCurve[i] = -1;
            pulseCurve[i + 128] = 1;
        }
        App.context.pulseCurve = pulseCurve;
        
        var constantOneCurve = new Float32Array(2);
        constantOneCurve[0] = 1;
        constantOneCurve[1] = 1;
        App.context.constantOneCurve = constantOneCurve;
        
        App.context.createPulseOscillator = function() {
            var node = this.createOscillator();
            node.type = 'sawtooth';
            
            var pulseShaper = App.context.createWaveShaper();
            pulseShaper.curve = this.pulseCurve;
            node.connect(pulseShaper);
            var widthGain = App.context.createGain();
            widthGain.gain.value = 0;
            node.width = widthGain.gain;
            widthGain.connect(pulseShaper);
            
            var constantOneShaper = this.createWaveShaper();
            constantOneShaper.curve = this.constantOneCurve;
            node.connect(constantOneShaper);
            constantOneShaper.connect(widthGain);

            node.connect = function(...args) {
                pulseShaper.connect(...args);
                return node;
            };
            
            node.disconnect = function(...args) {
                pulseShaper.disconnect(...args);
                return node;
            };
            
            return node;
        };
        
        // The control panel is laid out for at least 1024x768. Below that the
        // panel is withheld (UnsupportedItemView explains why), but the synth
        // still runs: notes from Ouarpeggiator or Web MIDI keep playing, and
        // the Ouarpeggiator bridge reports the missing panel to its peer.
        App.screenTooSmall = screen.width < 1024 || screen.height < 768;

        var junoLayout = new JunoLayout();
        var headerView = new HeaderItemView();
        var unsupported = new UnsupportedItemView();
        App.contextMenu = new ClickMenuItemView();
        
        
        junoLayout.listenTo(headerView, 'reset', junoLayout.handleReset);
        junoLayout.listenTo(headerView, 'share', junoLayout.sharePatch);
        
        Backbone.Wreqr.radio.channel('patch').vent.on('reset', function() {
            headerView.resetName();
        });
        
        Backbone.Wreqr.radio.channel('patch').vent.on('setName', function(name) {
            headerView.setName(name);
        });
                
        App.router = Routers;
        App.start();
        
        
        
        if(App.screenTooSmall) {
            App.content.show(unsupported);
        } else {
            App.content.show(junoLayout);
            App.header.show(headerView);
            App.menu.show(App.contextMenu);
        }
});
});
