Pod::Spec.new do |s|
  s.name           = 'QabzaLiveActivityBridge'  # not the widget target's name: two Swift modules can't share one
  s.version        = '1.0.0'
  s.summary        = 'Recording Live Activity for Qabza'
  s.description    = 'Starts, updates and ends the Lock Screen / Dynamic Island Live Activity while an activity records.'
  s.license        = 'UNLICENSED'
  s.author         = 'Qabza'
  s.homepage       = 'https://github.com/Rafey16504/Qabza'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'ActivityKit'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
