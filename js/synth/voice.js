define([
    'application',
    'util',
    'synth/dco',
    'synth/vcf',
    'synth/env',
    'synth/hpf',
    'synth/vca'
],

    function(App, util, DCO, VCF, ENV, HPF, VCA) {

        // Settings of the shared tuna.js chorus: off, I and II
        var CHORUS_SETTINGS = [
            { bypass: 1 },
            { bypass: 0, feedback: 0, delay: 0.3, rate: 0.5 },
            { bypass: 0, feedback: 0, delay: 0.6, rate: 0.8 }
        ];

        return Backbone.Marionette.Object.extend({
            initialize: function(data) {

                this.createComponents(data);

                // Mix Backbone.Events into the ENV to sync the amp and filter envelopes
                _.extend(this.env, Backbone.Events);

                // Mix Backbone.Events into the DCO to sync changes to the LFO
                // and manage oscillator lifetime
                _.extend(this.dco, Backbone.Events);

                this.createListeners();

                // Connect nodes
                this.connect(this.lfo.pitchMod, this.dco.input);
                this.connect(this.lfo.pwmMod, this.dco.pwm);
                this.connect(this.lfo.freqMod, this.vcf.detune);
                this.connect(this.dco.output, this.hpf.input);
                this.connect(this.hpf.output, this.vcf.input);
                this.connect(this.vcf.output, this.vca.input);
                this.connect(this.vca.output, this.env.input);
                this.connect(this.env.output, this.cho.input);

            },

            connect: function(output, input) {
                if(_.isArray(output)) {
                    _.forEach(output, function(outputNode) {
                        outputNode.connect(input);
                    });
                } else if(_.isArray(input)) {
                    _.forEach(input, function(inputNode) {
                        output.connect(inputNode);
                    });
                } else {
                    output.connect(input);
                }
            },

            createComponents: function(data) {
                var options = data.synthOptions;
                // Envelope constants
                var envConstants = {
                    envelopeOffset: 0.0015,
                    attackMax: 3,
                    decayReleaseMax: 12
                };
                
                var chorusLevels = [
                    'chorusOff',
                    'chorusI',
                    'chorusII'
                ];
                
                var newLevel = chorusLevels[options.chorusLevel];
                
                // A per-voice chorus "detune" oscillator used to be created
                // here. It was started but never stopped — leaking a running
                // oscillator on every note — and, because its closure was
                // captured once by the shared chorus object's setters, it only
                // ever detuned the first voice while adding an audible pitch
                // drift to it. Removed entirely: dco.js already applies a
                // static per-voice ±8-cent detune for analogue warmth, without
                // the drift or the leak.
                var chorusSetup = (value) => {
                    Object.assign(this.cho, CHORUS_SETTINGS[value]);
                };

                this.vcf = new VCF({
                    frequency: options.vcfFreq,
                    res: options.res,
                    envelope: options.envelope,
                    vcfEnv: options.vcfEnv,
                    envConstants: envConstants,
                    inverted: options.vcfInverted,
                    keyFreq: options.frequency,
                    keyFollow: options.keyFollow
                });

                this.env = new ENV({
                    envelope: options.envelope,
                    maxLevel: 1, // the level fader is in the VCA
                    envConstants: envConstants
                });

                this.dco = new DCO({
                    frequency: options.frequency,
                    waveform: options.waveform,
                    lfoPwmEnabled: options.lfoPwmEnabled
                });

                this.hpf = new HPF({
                    frequency: options.hpf
                });

                this.vca = new VCA({
                    maxLevel: options.volume
                });

                this.lfo = data.lfo;
                this.lfo.rate = options.lfoRate;
                this.lfo.delay = options.lfoDelay;
                this.lfo.pwmEnabled = options.lfoPwmEnabled;
                this.lfo.freqMod = options.lfoFreqMod;
                this.lfo.pitchMod = options.lfoPitchMod;
                this.lfo.pwmMod = options.waveform.pulseWidth;

                this.cho = data.cho;

                // Make the tuna.js chorus effect responsive to the UI
                if(!_.has(this.cho, 'chorusOff')) {
                    Object.defineProperties(this.cho, {
                        'chorusOff': {
                            'set': function() {
                                chorusSetup(0);
                            }
                        },
                        'chorusI': {
                            'set': function() {
                                chorusSetup(1);
                            }
                        },
                        'chorusII': {
                            'set': function() {
                                chorusSetup(2);
                            }
                        }
                    });
                }
                
                this.cho[newLevel] = true;
            },

            createListeners: function() {
                // After all the oscillators are stopped, remove the voice from the pool
                // and disconnect it from the graph for garbage collection
                var triggerKillVoice = _.after(this.dco.NUM_OSCILLATORS, function() {
                    this.trigger('killVoice');
                    this.disconnect();
                }.bind(this));

                this.listenTo(this.env, 'attack', function(newAttack) {
                    this.vcf.attack = newAttack;
                });

                this.listenTo(this.env, 'decay', function(newDecay) {
                    this.vcf.decay = newDecay;
                });

                this.listenTo(this.env, 'sustain', function(newSustain) {
                    this.vcf.sustain = newSustain;
                });

                this.listenTo(this.env, 'release', function(newRelease) {
                    this.vcf.release = newRelease;
                });

                this.listenTo(this.dco, 'destroyed', triggerKillVoice);

                this.listenTo(this.dco, 'pwm', function(pwmValue) {
                    this.lfo.pwmMod = pwmValue;
                });

                this.listenTo(this.dco, 'lfoPwmEnabled', function(enabled) {
                    this.lfo.pwmEnabled = enabled;
                });
            },

            noteOn: function() {
                this.lfo.noteOn();
                this.env.noteOn();
                this.vcf.noteOn();
            },

            noteOff: function() {
                this.listenTo(this.env, 'noteOff', this.dco.noteOff.bind(this.dco));
                this.env.noteOff();
                this.vcf.noteOff();
            },

            stealNote: function() {
                this.dco.noteOff();
            },

            disconnect: function() {
                util.unplug(this.env.output, this.cho.input);
                util.unplug(this.vca.output, this.env.input);
                this.vcf.disconnect();
                util.unplug(this.hpf.output);

                // Disconnect the LFO from this voice only: all voices share it,
                // and a disconnect() without a destination would silence the
                // vibrato, filter and pulse width modulation of the others
                _.each(this.dco.input, (detune) => { util.unplug(this.lfo.pitchMod, detune); });
                _.each(this.vcf.detune, (detune) => { util.unplug(this.lfo.freqMod, detune); });
                util.unplug(this.lfo.pwmMod, this.dco.pwm);

                _.each(this.dco.output, function(node) { util.unplug(node); });

                this.stopListening();
            }
    });
});