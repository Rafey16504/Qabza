Pod::Spec.new do |s|
  s.name           = 'QabzaVoice'
  s.version        = '1.0.0'
  s.summary        = 'Spoken route directions for the Qabza recorder'
  s.description    = 'Speaks short directions over other audio (ducked, not stopped), with the screen off too.'
  s.license        = 'UNLICENSED'
  s.author         = 'Qabza'
  s.homepage       = 'https://github.com/Rafey16504/Qabza'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'AVFoundation'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
