define([
    'application',
    'util'
],
    
    function(App, util) {
        function VCA(options) {
            const amplifier = App.context.createGain();
            this.input = amplifier;
            this.output = amplifier;
            
            function init() {
                amplifier.gain.value = util.getLevelGain(options.maxLevel);
            }
            
            function setLevel(level) {
                const now = App.context.currentTime;
                amplifier.gain.cancelScheduledValues(now);
                amplifier.gain.setValueAtTime(level, now);
            }
            
            Object.defineProperties(this, {
                'level': {
                    'set': function(value) { setLevel(util.getLevelGain(value)); }
                }
            });
            
            return init();
        }
        return VCA;
    }

);