define([
    'application',
    'util'
],
    
    function(App, util) {

        // Depth of the modulation in cents, for a fader at its maximum
        var PITCH_CENTS = 400;
        var FREQ_CENTS = 4200; // 3.5 octaves

        function getDelay(value) {
            return util.getFaderCurve(value) * 3;
        }

        function getRate(value) {
            return util.getFaderCurve(value) * 25;
        }

        function LFO(options) {
            var lfo = App.context.createOscillator();
            var pitchMod = App.context.createGain();
            var freqMod = App.context.createGain();
            var pwmMod = App.context.createGain();
            
            var delayTime = getDelay(options.lfoDelay);
            var pitchModFactor = options.lfoPitch * PITCH_CENTS;
            var freqModFactor = options.lfoFreq * FREQ_CENTS;
            var pwmModFactor = options.lfoPwm * PITCH_CENTS;
            var pwmModEnabled = options.lfoPwmEnabled;
            
            function init() {
                lfo.type = 'triangle';
                lfo.frequency.value = options.lfoRate;
                lfo.start(0);
                
                pitchMod.gain.value = 0;
                freqMod.gain.value = 0;
                pwmMod.gain.value = 0;
                
                lfo.connect(pitchMod);
                lfo.connect(freqMod);
                lfo.connect(pwmMod);
            }
            
            function setPitchMod() {
                var now = App.context.currentTime;
                pitchMod.gain.cancelScheduledValues(now);
                pitchMod.gain.setValueAtTime(pitchModFactor, now);
            }
            
            function setFreqMod() {
                var now = App.context.currentTime;
                freqMod.gain.cancelScheduledValues(now);
                freqMod.gain.setValueAtTime(freqModFactor, now);
            }
            
            function setPwmMod() {
                var now = App.context.currentTime;
                if(pwmModEnabled) {
                    pwmMod.gain.cancelScheduledValues(now);
                    pwmMod.gain.setValueAtTime(pwmModFactor, now);
                }
            }
            
            function setRate(value) {
                var now = App.context.currentTime;
                lfo.frequency.cancelScheduledValues(now);
                lfo.frequency.setValueAtTime(getRate(value), now);
            }
            
            function disablePwmMod() {
                var now = App.context.currentTime;
                pwmMod.gain.cancelScheduledValues(now);
                pwmMod.gain.setValueAtTime(0, now);
            }
            
            // Trigger the LFO on a keypress
            this.noteOn = function() {
                var now = App.context.currentTime;
            
                pitchMod.gain.cancelScheduledValues(now);
                pitchMod.gain.setValueAtTime(0, now);
                pitchMod.gain.linearRampToValueAtTime(pitchModFactor, now + delayTime);
            
                freqMod.gain.cancelScheduledValues(now);
                freqMod.gain.setValueAtTime(0, now);
                freqMod.gain.linearRampToValueAtTime(freqModFactor, now + delayTime);
                
                if(pwmModEnabled) {
                    pwmMod.gain.cancelScheduledValues(now);
                    pwmMod.gain.setValueAtTime(0, now);
                    pwmMod.gain.linearRampToValueAtTime(pwmModFactor, now + delayTime);
                }
            };
                
            Object.defineProperties(this, {
                'pitchMod': {
                    'get': function() { return pitchMod; },
                    'set': function(value) {
                        pitchModFactor = value * PITCH_CENTS;
                        setPitchMod();
                    }
                },
                'freqMod': {
                    'get': function() { return freqMod; },
                    'set': function(value) {
                        freqModFactor = value * FREQ_CENTS;
                        setFreqMod();
                    }
                },
                'pwmMod': {
                    'get': function() { return pwmMod; },
                    'set': function(value) {
                        pwmModFactor = util.getFaderCurve(value) * 0.8;
                        setPwmMod();
                    }
                },
                'pwmEnabled': {
                    'set': function(value) {
                        pwmModEnabled = value;
                        if(pwmModEnabled) {
                            setPwmMod();
                        } else {
                            disablePwmMod();
                        }
                    }
                },
                'rate': {
                    'set': function(value) { setRate(value); }
                },
                'delay': {
                    'set': function(value) { delayTime = getDelay(value); }
                }
            });
            
            return init();

        }
        
        return LFO;
    }
);