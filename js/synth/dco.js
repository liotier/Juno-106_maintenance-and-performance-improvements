define([
    'application',
    'util'
],
    
    function(App, util) {

        // From the model's pulse width, itself 0.8 of the fader, to the width
        // of the oscillator: 0 is a square wave, 1 no wave at all
        var WIDTH_FACTOR = 0.8;

        // Shared noise buffer — allocated once, reused by all voices
        var sharedNoiseBuffer = null;
        function getSharedNoiseBuffer() {
            if (!sharedNoiseBuffer) {
                var bufferSize = App.context.sampleRate;
                sharedNoiseBuffer = App.context.createBuffer(1, bufferSize, App.context.sampleRate);
                var output = sharedNoiseBuffer.getChannelData(0);
                for (var i = 0; i < bufferSize; i++) {
                    output[i] = Math.random() * 2 - 1;
                }
            }
            return sharedNoiseBuffer;
        }

        function DCO(options) {

            var input = [];
            var output = [];
            var oscillators = [];

            this.input = input;
            this.output = output;
            this.oscillators = oscillators;

            // Small random per-voice detuning for analogue warmth (±8 cents)
            var voiceDetune = (Math.random() * 2 - 1) * 8;
            var pitchBendCents = 0;

            var lfoPwmEnabled = options.lfoPwmEnabled;
            var sawtooth = createOsc(options.frequency, 'sawtooth', options.waveform.sawtoothLevel);
            var pulseWidth;
            var pulseWidthNode;
            var pulse = createPulse(options.frequency, options.waveform.pulseWidth, options.waveform.pulseLevel);
            var sub = createOsc(options.frequency / 2, 'square', options.waveform.subLevel);
            var noise = createNoise(options.waveform.noiseLevel);
            
            
            var init = () => {
                // Start the oscillators, set up mod inputs
                _.each(oscillators, (oscillator) => {
                    oscillator.start(0);
                    oscillator.onended = () => { this.trigger('destroyed'); };
                    if(oscillator.frequency) {
                        // Apply per-voice static detuning for analogue warmth
                        oscillator.detune.value = voiceDetune;
                        input.push(oscillator.detune);
                    }
                });

                this.NUM_OSCILLATORS = oscillators.length;
            };
            
            function setSubLevel(level) {
                var now = App.context.currentTime;
                sub.gain.cancelScheduledValues(now);
                sub.gain.setValueAtTime(level, now);
            }
        
            function setSawtoothLevel(level) {
                var now = App.context.currentTime;
                sawtooth.gain.cancelScheduledValues(now);
                sawtooth.gain.setValueAtTime(level, now);
            }
            
            function setPulseLevel(level) {
                var now = App.context.currentTime;
                pulse.gain.cancelScheduledValues(now);
                pulse.gain.setValueAtTime(level, now);
            }
            
            function setNoiseLevel(level) {
                var now = App.context.currentTime;
                noise.gain.cancelScheduledValues(now);
                noise.gain.setValueAtTime(level, now);
            }
            
            function setPulseWidth(width) {
                var now = App.context.currentTime;
                
                if(_.isUndefined(width)) {
                    width = pulseWidth;
                }
                pulseWidthNode.cancelScheduledValues(now);
                pulseWidthNode.setValueAtTime(width, now);
            }
            
            function createNoise(level) {
                var gain;

                var whiteNoise = App.context.createBufferSource();
                whiteNoise.buffer = getSharedNoiseBuffer();
                whiteNoise.loop = true;
                
                gain = App.context.createGain();
                gain.gain.value = level;
                whiteNoise.connect(gain);
                
                oscillators.push(whiteNoise);
                output.push(gain);
                return gain;
            }
            
            function createPulse(frequency, pwm, level) {
                var osc = App.context.createPulseOscillator();
                var gain = App.context.createGain();
                
                pwm = pwm * WIDTH_FACTOR;
                
                osc.frequency.value = frequency;
                gain.gain.value = util.getFaderCurve(level);
                osc.connect(gain);
                
                if(lfoPwmEnabled) {
                    osc.width.value = 0;
                } else {
                    osc.width.value = pwm;
                }
                
                oscillators.push(osc);
                output.push(gain);
                pulseWidthNode = osc.width;
                pulseWidth = pwm;
                return gain;
            }
        
            function createOsc(frequency, type, level) {
                var osc = App.context.createOscillator();
                var gain = App.context.createGain();
                osc.type = type;
                osc.frequency.value = frequency;
                gain.gain.value = level;
                osc.connect(gain);
                oscillators.push(osc);
                output.push(gain);
                return gain;
            }
        
            // Stop the oscillators immediately for note-stealing or after the
            // release envelope completes
            this.noteOff = function(releaseLength = 0) {
                var now = App.context.currentTime;
                
                _.each(oscillators, function(oscillator) {
                    oscillator.stop(now + releaseLength);
                });
            };
        
            // Glide all pitched oscillators from fromFreq to toFreq over glideTime seconds
            this.portamento = function(fromFreq, toFreq, glideTime) {
                var now = App.context.currentTime;
                _.each(oscillators, function(oscillator) {
                    if(!oscillator.frequency) return; // skip noise
                    var targetFreq = oscillator.frequency.value;
                    var ratio = toFreq / fromFreq;
                    var startFreq = targetFreq / ratio;
                    oscillator.frequency.cancelScheduledValues(now);
                    oscillator.frequency.setValueAtTime(startFreq, now);
                    oscillator.frequency.linearRampToValueAtTime(targetFreq, now + glideTime);
                });
            };

            Object.defineProperties(this, {
                'sawtooth': {
                    'set': function(value) { setSawtoothLevel(value); }
                },
                'pulse': {
                    'set': function(value) { setPulseLevel(util.getFaderCurve(value)); }
                },
                'sub': {
                    'set': function(value) { setSubLevel(value); }
                },
                'noise': {
                    'set': function(value) { setNoiseLevel(value); }
                },
                'pwm': {
                    'get': function() { return pulseWidthNode; },
                    // The fader's value; a new note gets the model's
                    // getPulseWidth(), 0.8 of it
                    'set': function(value) {
                        var modelWidth = value * 0.8;
                        pulseWidth = modelWidth * WIDTH_FACTOR;
                        if(!lfoPwmEnabled) {
                            setPulseWidth();
                        }
                        this.trigger('pwm', modelWidth);
                    }
                },
                'lfoPwmEnabled': {
                    'set': function(value) {
                        lfoPwmEnabled = value;
                        if(value === 1) {
                            setPulseWidth(0);
                        } else {
                            setPulseWidth();
                        }
                        this.trigger('lfoPwmEnabled', value);
                    }
                },
                'pitchBend': {
                    'set': function(semitones) {
                        pitchBendCents = semitones * 100;
                        var totalCents = voiceDetune + pitchBendCents;
                        var now = App.context.currentTime;
                        _.each(oscillators, function(oscillator) {
                            if(!oscillator.detune) return;
                            oscillator.detune.cancelScheduledValues(now);
                            oscillator.detune.setValueAtTime(totalCents, now);
                        });
                    }
                }
            });

            return init();
           
        }
        
        return DCO;
    }
);
