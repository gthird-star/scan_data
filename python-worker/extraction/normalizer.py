import re

# Kamus pemetaan kewarganegaraan baku
COUNTRY_MAP = {
    "china": "China",
    "rrc": "China",
    "prc": "China",
    "p.r.c": "China",
    "tiongkok": "China",
    "people's republic of china": "China",
    
    "korea": "Korea Selatan",
    "korsel": "Korea Selatan",
    "korea selatan": "Korea Selatan",
    "south korea": "Korea Selatan",
    "republic of korea": "Korea Selatan",
    "rok": "Korea Selatan",
    
    "jepang": "Jepang",
    "japan": "Jepang",
    "jpn": "Jepang",
    
    "india": "India",
    "ind": "India",
    
    "malaysia": "Malaysia",
    "mys": "Malaysia",
    
    "singapura": "Singapura",
    "singapore": "Singapura",
    "sgp": "Singapura",
    
    "taiwan": "Taiwan",
    "roc": "Taiwan",
    "chinese taipei": "Taiwan",
    
    "amerika": "Amerika Serikat",
    "amerika serikat": "Amerika Serikat",
    "usa": "Amerika Serikat",
    "u.s.a": "Amerika Serikat",
    "united states": "Amerika Serikat",
    "united states of america": "Amerika Serikat",
}

# Daftar akronim jabatan yang harus dipertahankan tetap huruf kapital
PRESERVE_ACRONYMS = {
    "CEO", "COO", "CFO", "CTO", "GM", "VP", "AVP", "HR", "HRD", 
    "IT", "QA", "QC", "HSE", "R&D", "PIC", "PM", "SPV", "OD",
    "SHE", "EHS", "OHS", "SR", "JR", "DR", "IR", "PP"
}

def normalize_kewarganegaraan(raw: str) -> str:
    if not raw:
        return ""
    cleaned = " ".join(raw.strip().split())
    lower_val = cleaned.lower()
    
    if lower_val in COUNTRY_MAP:
        return COUNTRY_MAP[lower_val]
    
    # Check partial or variations
    for k, v in COUNTRY_MAP.items():
        if k in lower_val or lower_val in k:
            return v
            
    # Default: Title Case rapi
    # Handle capitalization properly
    words = cleaned.split()
    title_words = []
    for w in words:
        if w.upper() in ["OF", "THE", "AND", "DE", "DA"]:
            title_words.append(w.lower())
        else:
            title_words.append(w.capitalize())
    return " ".join(title_words)


def normalize_document_number(raw: str) -> str:
    """Normalize RPTKA / SK / Visa / Passport numbers and fix Roman numeral '1' -> 'I'."""
    if not raw:
        return ""
    cleaned = " ".join(raw.strip().split())
    # Fix Roman numerals often misread as '1' (e.g. Kep- 1 / IX - 1 -> Kep- I / IX - I when adjacent to roman context or dashes)
    # General fix: replace standalone '1' or '1' adjacent to Roman letters/dashes with 'I'
    cleaned = re.sub(r'\b1\b(?=\s*[-/])', 'I', cleaned)
    cleaned = re.sub(r'(?<=[IVXLCDM])1\b', 'I', cleaned)
    cleaned = re.sub(r'\b(?<=[-/\s])1(?=[/\s-]|$)', 'I', cleaned)
    return cleaned

def normalize_spacing_general(raw: str) -> str:
    if not raw:
        return ""
    # Clean up spacing around ampersand and excessive spaces in passport/kitas
    s = str(raw).strip()
    s = re.sub(r'\s*&\s*', ' & ', s)
    return " ".join(s.split())

def normalize_jabatan(raw: str) -> str:
    if not raw:
        return ""
    cleaned = " ".join(raw.strip().split())
    if not cleaned:
        return ""
        
    words = cleaned.split()
    result_words = []
    for w in words:
        w_clean = re.sub(r'[^a-zA-Z&./-]', '', w)
        w_upper = w.upper()
        
        # Check exact or punctuation-stripped match in preserve acronyms
        if w_upper in PRESERVE_ACRONYMS or re.sub(r'[^a-zA-Z]', '', w_upper) in PRESERVE_ACRONYMS:
            result_words.append(w.upper())
        elif '/' in w or '&' in w:
            # Handle compound acronyms like R&D or A/V
            sub_parts = re.split(r'([/&])', w)
            formatted_parts = []
            for sp in sub_parts:
                if sp in ['/', '&']:
                    formatted_parts.append(sp)
                elif sp.upper() in PRESERVE_ACRONYMS:
                    formatted_parts.append(sp.upper())
                else:
                    formatted_parts.append(sp.capitalize())
            result_words.append("".join(formatted_parts))
        else:
            # Standard Title Case, lower if minor connecting word unless first word
            lower_w = w.lower()
            if lower_w in ['dan', 'and', 'of', 'the', 'for', 'di', 'pada'] and result_words:
                result_words.append(lower_w)
            else:
                result_words.append(w.capitalize())
                
    return " ".join(result_words)
