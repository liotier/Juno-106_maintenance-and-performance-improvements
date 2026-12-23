define([
    'application',
    'util'
],
    
    function(App, util) {
        function VCA(options) {
            var amplifier = App.context.createGain();
            this.input = amplifier;
            this.output = amplifier;
            
            function init() {
                amplifier.gain.value = getGain(options.maxLevel);
            }
            
            // Squared, as notes have always sounded: the level used to count
            // once here and once in the envelope, which a held note missed
            function getGain(level) {
                return 0.25 * level * level;
            }
            
            function setLevel(level) {
                var now = App.context.currentTime;
                amplifier.gain.cancelScheduledValues(now);
                amplifier.gain.setValueAtTime(level, now);
            }
            
            Object.defineProperties(this, {
                'level': {
                    'set': function(value) { setLevel(getGain(value)); }
                }
            });
            
            return init();
        }
        return VCA;    
    }

);